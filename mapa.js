/* São Luís em 3D, toda cinza; só os imóveis à venda têm cor. Os dados vêm de mapa.json, casas-1.json e casas-2.json (feitos por 3d/mapa.py).
   Abre só com o chão, as ruas e os imóveis; as casas entram depois, por casas(1) e casas(2) */
const COR = {fundo: 0x1B1B1A, terra: 0x363634, agua: 0x202122, praia: 0x55534E, copa: 0x3D403A, vidro: 0x6E4A17, laje: 0xEDB45C, rua: 0x4C4B48, casa: 0x868480, alvo: 0xE9AE4F, vivo: 0xFFDC97, velho: 0xA3977F};   // cinza; aceso, só o que está à venda
const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)), i16 = b => new Int16Array(bytes(b).buffer);

export default async function mapa(T, D, caixa, IMOVEIS, abrirFicha, {preco, curtinho, E, foto, velho, abre, bairros}) {
  const [LA, LO, KX, KY] = D.origem, U = 1 / D.escala;
  const dedo = matchMedia('(pointer:coarse)').matches, calmo = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let nitidez = Math.min(devicePixelRatio, dedo ? 1.6 : 2), lentos = 0, ultimoQuadro = 0;
  const render = new T.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
  render.setPixelRatio(nitidez); render.shadowMap.enabled = true; render.shadowMap.type = T.PCFSoftShadowMap; render.shadowMap.autoUpdate = false;
  const tela = render.domElement, pinos = caixa.querySelector('.pinos'), cartela = caixa.querySelector('.cartela'), botoes = caixa.querySelector('.lupa'); caixa.prepend(tela);
  const cena = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 10, 9e4); cena.background = new T.Color(COR.fundo); cena.fog = new T.Fog(COR.fundo, 1, 2);
  const ceuLuz = new T.HemisphereLight(0xffffff, 0xC4C2BE, 1.6); cena.add(ceuLuz);
  const sol = new T.DirectionalLight(0xffffff, 2.35); sol.castShadow = true; sol.shadow.mapSize.setScalar(dedo ? 1024 : 2048); sol.shadow.radius = 3; sol.shadow.bias = -.002; cena.add(sol, sol.target);

  /* chão: camadas pintadas na ordem, sem brigar por profundidade */
  const plano = (geo, cor, ordem) => { const m = new T.Mesh(geo, new T.MeshLambertMaterial({color: cor, depthTest: false, depthWrite: false})); m.renderOrder = ordem; m.receiveShadow = true; m.frustumCulled = false; cena.add(m); return m; };
  const chato = pos => { const g = new T.BufferGeometry(), p = new Float32Array(pos); g.setAttribute('position', new T.BufferAttribute(p, 3)); const n = new Float32Array(p.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new T.BufferAttribute(n, 3)); return g; };
  const [mx0, my0, mx1, my1] = D.moldura; plano(new T.PlaneGeometry(9e4, 9e4).rotateX(-Math.PI / 2), COR.terra, -9);
  function* formas(v) { for (let i = 0; i < v.length;) { const n = v[i], h = v[i + 1] / 10, p = []; i += 2; for (let k = 0; k < n; k++, i += 2) p.push(new T.Vector2(v[i] * U, v[i + 1] * U)); yield [p, h]; } }
  const tampa = (p, y, sai) => { for (const t of T.ShapeUtils.triangulateShape(p, [])) { const [a, b, c] = t.map(i => p[i]), cima = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0; for (const q of cima ? [a, b, c] : [a, c, b]) sai.push(q.x, y, q.y); } };
  let v = []; for (const [p] of formas(i16(D.agua))) tampa(p, 0, v); plano(chato(v), COR.agua, -8);
  v = []; for (const [p] of formas(i16(D.praias))) tampa(p, 0, v); plano(chato(v), COR.praia, -7.5);
  v = []; for (const [p, w] of formas(i16(D.ruas))) { for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], L = a.distanceTo(b) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, m = w / 2, s = m * .7, nx = -uy * m, ny = ux * m, ax = a.x - ux * s, ay = a.y - uy * s, bx = b.x + ux * s, by = b.y + uy * s;
    v.push(ax - nx, 0, ay - ny, ax + nx, 0, ay + ny, bx + nx, 0, by + ny, ax - nx, 0, ay - ny, bx + nx, 0, by + ny, bx - nx, 0, by - ny);
  } }
  plano(chato(v), COR.rua, -7);

  /* prédios com contorno cadastrado */
  function erguer(lista) {
    const pos = [], cor = [], base = .74;
    for (const [p, h] of lista) {
      const horario = T.ShapeUtils.area(p) < 0;
      for (let i = 0; i < p.length; i++) { let a = p[i], b = p[(i + 1) % p.length]; if (!horario) [a, b] = [b, a]; pos.push(a.x, 0, a.y, b.x, 0, b.y, b.x, h, b.y, a.x, 0, a.y, b.x, h, b.y, a.x, h, a.y); for (const c of [base, base, 1, base, 1, 1]) cor.push(c, c, c); }
      const antes = pos.length; tampa(p, h, pos); for (let i = antes; i < pos.length; i++) cor.push(1);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cor, 3)); g.computeVertexNormals(); return g;
  }
  /* andares e janelas desenhados na parede pelo próprio material: detalhe de perto sem pesar nada */
  const fachada = m => { m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; varying vec3 vP; varying float vT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 mm = modelMatrix;
      #ifdef USE_INSTANCING
        mm = modelMatrix * instanceMatrix;
      #endif
      #ifdef USE_INSTANCING
        vT = .93 + .09 * fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
      #else
        vT = 1.;
      #endif
      vM = (mm * vec4(position, 1.)).xyz; vP = normalize(mat3(mm) * normal);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; varying vec3 vP; varying float vT;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vP); diffuseColor.rgb *= vT; float parede = 1. - smoothstep(.2, .6, abs(n.y)); vec2 q = vec2(dot(vM.xz, vec2(-n.z, n.x)) / 3.4, vM.y / 3.1); vec2 f = fwidth(q), j = fract(q);
        float perto = 1. - smoothstep(.18, .55, max(f.x, f.y)); vec2 w = smoothstep(vec2(.14, .30) - f, vec2(.14, .30) + f, j) * (1. - smoothstep(vec2(.86, .84) - f, vec2(.86, .84) + f, j));
        float sorte = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5); diffuseColor.rgb *= 1. - parede * mix(.12, w.x * w.y * (.20 + .16 * sorte), perto); }`);
  }; return m; };
  const claro = fachada(new T.MeshLambertMaterial({color: COR.casa, vertexColors: true, side: T.DoubleSide})), solido = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; cena.add(o); return o; };
  /* todos os prédios da cidade, em quadras de 1 km. Cada quadra vem da maior construção para a menor:
     perto desenha todas, longe só o começo da lista. Assim 230 mil prédios cabem num celular */
  const bloco = new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), bp = bloco.attributes.position, o = new T.Object3D(), quadras = [];
  bloco.setAttribute('color', new T.Float32BufferAttribute(Array.from({length: bp.count}, (_, i) => Array(3).fill(bp.getY(i) > .5 ? 1 : .74)).flat(), 3)); bloco.setIndex([...bloco.index.array].filter((_, i) => i < 18 || i >= 24));   // sem o fundo
  const pele = fachada(new T.MeshLambertMaterial({color: COR.casa, vertexColors: true})), teto = dedo ? 42000 : 150000, respiro = () => new Promise(r => setTimeout(r));
  let LADO = 1000, prontas = false;
  async function casas(C) {
    const cb = bytes(C.casas), dv = new DataView(cb.buffer), primeira = !!C.indice; let i = 0, feitas = 0;
    if (primeira) { LADO = C.lado; for (let q = 0; q < C.indice.length; q += 3) { const x0 = mx0 + C.indice[q] * LADO, z0 = my0 + C.indice[q + 1] * LADO, n = C.indice[q + 2]; quadras.push({n, x0, z0, tem: 0, x: x0 + LADO / 2, z: z0 + LADO / 2, d: 0}); } }
    for (const q of quadras) {
      if (primeira) { const m = q.m = new T.InstancedMesh(bloco, pele, q.n); m.boundingSphere = new T.Sphere(new T.Vector3(q.x, 20, q.z), LADO * .78); m.castShadow = m.receiveShadow = true; }
      const ate = primeira ? Math.ceil(q.n / 5) : q.n;
      for (let k = q.tem; k < ate; k++, i += 8) { o.position.set(q.x0 + dv.getUint16(i, true) / 60, 0, q.z0 + dv.getUint16(i + 2, true) / 60); o.rotation.y = -cb[i + 4] / 255 * Math.PI; o.scale.set(cb[i + 5] / 4, cb[i + 7] / 2, cb[i + 6] / 4); o.updateMatrix(); q.m.setMatrixAt(k, o.matrix); }
      q.tem = ate; q.m.instanceMatrix.needsUpdate = true; if (primeira) cena.add(q.m);
      if ((feitas += ate) > 12000) { feitas = 0; pedir(); await respiro(); }      // aos poucos, para o celular não travar
    }
    if (primeira) { solido(erguer(formas(i16(C.predios))), claro); plantar(C.verde); prontas = true; avisar(); } pedir();
  }
  const tronco = new T.Frustum(), pv = new T.Matrix4();
  function dosar() {
    tronco.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let soma = 0; const vis = [];
    for (const q of quadras) { if (!q.tem) continue; q.m.visible = tronco.intersectsSphere(q.m.boundingSphere); if (!q.m.visible) continue; q.d = Math.max(0, Math.hypot(q.x - cam.position.x, cam.position.y, q.z - cam.position.z) - LADO * .7); if (q.d > cena.fog.far) { q.m.visible = false; continue; } vis.push(q); q.f = Math.min(1, (2600 / Math.max(1, q.d)) ** 1.6); soma += q.n * q.f; }
    const k = Math.min(1, teto / soma); for (const q of vis) q.m.count = Math.min(q.tem, Math.ceil(q.n * Math.max(.04, q.f * (q.d < 900 ? 1 : k))));
  }

  /* coqueiros na orla e árvores nos vazios */
  const juntar = gs => { const g = new T.BufferGeometry(); for (const [a, t] of [['position', 3], ['normal', 3]]) g.setAttribute(a, new T.Float32BufferAttribute(gs.flatMap(q => [...(q.index ? q.toNonIndexed() : q).attributes[a].array]), t)); return g; };
  function plantar(verde) {
  const vb = bytes(verde), vd = new DataView(vb.buffer), tipos = [[], []]; for (let i = 0; i < Math.min(vb.length / 6, dedo ? 6000 : 1e9); i++) tipos[vb[i * 6 + 4]].push(i);
  const folhas = Array.from({length: 8}, (_, i) => { const g = new T.BufferGeometry(), l = .075; g.setAttribute('position', new T.Float32BufferAttribute([0, 1, -l * .4, .24, 1.07, -l, .24, 1.07, l, 0, 1, -l * .4, .24, 1.07, l, 0, 1, l * .4, .24, 1.07, -l, .5, .86, 0, .24, 1.07, l], 3)); g.computeVertexNormals(); return g.rotateY(i * Math.PI / 4 + .2); });
  const modelos = [juntar([new T.IcosahedronGeometry(.42, dedo ? 0 : 1).scale(1, .82, 1).translate(0, .55, 0), new T.CylinderGeometry(.05, .07, .35, 5).translate(0, .15, 0)]), juntar([new T.CylinderGeometry(.018, .034, 1, 5).translate(0, .5, 0), ...folhas])];
  tipos.forEach((ids, t) => {
    const m = new T.InstancedMesh(modelos[t], new T.MeshLambertMaterial({color: COR.copa, side: T.DoubleSide}), ids.length);
    ids.forEach((i, k) => { const h = vb[i * 6 + 5] / 10; o.position.set(vd.getInt16(i * 6, true) * U, 0, vd.getInt16(i * 6 + 2, true) * U); o.rotation.y = i * 2.4; o.scale.setScalar(h); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
    m.castShadow = true; m.frustumCulled = false; cena.add(m);
  });
  }

  /* imóveis: com endereço certo o prédio ganha cor; só com o bairro, vira um círculo no chão */
  const xy = (la, lo) => [(lo - LO) * KX, -(la - LA) * KY], pontos = new Map();
  IMOVEIS.forEach((i, n) => {
    const c = i.lugar ? xy(i.lugar[0], i.lugar[1]) : D.bairros[i.onde]; if (!c) return;
    const chave = i.lugar ? i.lugar.slice(0, 2).join() : i.onde;
    if (!pontos.has(chave)) pontos.set(chave, {x: c[0], z: c[1], h: 0, ns: [], todos: [], tipo: i.lugar?.[2] ?? 'bairro', onde: i.onde});
    pontos.get(chave).ns.push(n); pontos.get(chave).todos.push(n);
  });
  const lista = [...pontos.values()];
  for (const p of lista) {
    p.velho = p.ns.every(n => velho(IMOVEIS[n])); const base = p.velho ? COR.velho : COR.alvo;
    p.cor = new T.MeshLambertMaterial({color: base, side: T.DoubleSide});
    if (p.tipo === 'bairro') { p.corpo = plano(new T.CircleGeometry(120, 64).rotateX(-Math.PI / 2).translate(p.x, 0, p.z), base, -6); p.cor = p.corpo.material; p.cor.transparent = true; p.cor.opacity = .16; continue; }
    const a = D.alvos.find(a => { const [x, z] = xy(...a.lugar); return Math.hypot(x - p.x, z - p.z) < 5; }); p.h = a?.h ?? 40;
    const f = a?.p ?? [-11, -11, 11, -11, 11, 11, -11, 11].map((q, i) => q + (i % 2 ? p.z : p.x)), forma = []; for (let i = 0; i < f.length; i += 2) forma.push(new T.Vector2(f[i], f[i + 1]));
    p.x = forma.reduce((s, q) => s + q.x, 0) / forma.length; p.z = forma.reduce((s, q) => s + q.y, 0) / forma.length;
    if (p.tipo !== 'predio') { p.corpo = solido(erguer([[forma, p.h]]), p.cor); continue; }
    /* torre inteira: miolo de vidro, laje e varanda em cada andar, casa de máquinas no topo */
    const c0 = forma.reduce((s, q) => s.add(q), new T.Vector2()).divideScalar(forma.length), abre = k => forma.map(q => { const d = q.clone().sub(c0); return c0.clone().add(d.multiplyScalar(1 + k / Math.max(4, d.length()))); }), lajes = [], AND = 3.1, n = Math.round(p.h / AND); p.h = n * AND + 5;
    const fatia = (f, de, ate) => { const g = erguer([[f, ate - de]]); g.translate(0, de, 0); return g; }, larga = abre(1.5), topo = abre(-6);
    for (let k = 0; k <= n; k++) lajes.push(fatia(larga, k * AND - .02, k * AND + .42)); for (let k = 1; k < n; k++) lajes.push(fatia(abre(1.35), k * AND + .42, k * AND + 1.1));
    p.corpo = solido(fatia(forma, 0, n * AND), fachada(new T.MeshLambertMaterial({color: COR.vidro, side: T.DoubleSide}))); p.cor.color.set(p.velho ? COR.velho : COR.laje); p.torre = true; solido(juntar(lajes), p.cor); solido(fatia(topo, n * AND + .4, p.h), p.cor);
  }
  /* a etiqueta mostra sempre um preço: o menor dali, e quantos imóveis há além dele */
  const menor = ns => { const L = ns.map(n => IMOVEIS[n]), novos = L.filter(i => !velho(i)), Q = novos.length ? novos : L, v = Math.min(...Q.map(i => i.valor || Infinity)), a = Math.min(...Q.map(i => i.aluguel || Infinity)); return v < Infinity ? E(curtinho(v).replace(/ milh(ão|ões)/, ' mi')) : a < Infinity ? E(curtinho(a)) + '/mês' : 'Consulte'; };
  function rotular(p, ns = p.ns) {
    p.b.innerHTML = `<span>${menor(ns)}${ns.length > 1 ? ` <i>+${ns.length - 1}</i>` : ''}</span>`; p.w = 0; p.b.classList.remove('ponto');
    p.b.setAttribute('aria-label', ns !== p.ns ? `${ns.length} imóveis perto de ${p.onde}, a partir de ${menor(ns)}, aproximar` : `${p.ns.length > 3 ? `${p.ns.length} imóveis, a partir de ${menor(ns)}` : p.ns.map(n => `${IMOVEIS[n].nome}, ${preco(IMOVEIS[n])}`).join('; ')}, ${p.onde}`);
  }
  lista.forEach(p => {
    const b = p.b = document.createElement('button'), i = IMOVEIS[p.ns[0]]; b.type = 'button'; b.className = 'pino' + (p.tipo === 'bairro' ? ' perto' : '');
    p.peso = (p.velho ? 0 : 20) + p.ns.length * 2 + (p.tipo !== 'bairro' ? 6 : 0) + (i.valor || 0) / 1e6 / 3;
    b.classList.toggle('velho', p.velho); rotular(p); b.addEventListener('click', () => p.turma ? abrirGrupo(p) : escolher(p)); pinos.append(b);
  });
  lista.sort((a, b) => b.peso - a.peso);

  /* nomes: bairros de longe, lugares de perto, água sempre */
  const nomes = [...Object.entries(D.bairros).filter(([n]) => n !== 'Alphaville' && n !== 'Centro').map(([n, [x, z]]) => [n, x, z, 0]), ...D.nomes].filter(([n], i, a) => a.findIndex(q => q[0] === n) === i)
    .map(([n, x, z, tipo]) => { const b = document.createElement('span'); b.className = 'nome ' + ['bairro', 'lugar', 'agua'][tipo]; b.textContent = n; b.setAttribute('aria-hidden', 'true'); pinos.append(b); return {b, x, z, tipo}; });

  /* câmera */
  const V = {x: 0, z: 0, d: 4000, az: 0, el: .6, o: 0}, limites = {d: [160, 11000], el: [.16, 1.5]}; let ativo = null, voo = null, pedido = 0, sombra = 0, LW = 1, LH = 1;
  const oeste = xy(-2.4952, -44.3035), GERAL = {x: oeste[0], z: oeste[1], d: 4600, az: -.42, el: .5}, retrato = () => LW < LH * .9;
  let modo = false, mudouSol = false;                                    // a pessoa pediu a luz do dia num prédio
  let passeio = 0;                                                       // quem escolhe um prédio ganha uma volta lenta em torno dele
  let embalo = 0;                                                        // soltou com velocidade: o mapa desliza e para
  const vista = q => ({...q, o: 0, d: q.d * (retrato() ? 1.5 : 1)});
  function limpar() { V.d = Math.max(limites.d[0], Math.min(limites.d[1], V.d)); V.el = Math.max(limites.el[0], Math.min(limites.el[1], V.el)); V.x = Math.max(mx0, Math.min(mx1, V.x)); V.z = Math.max(my0, Math.min(my1, V.z)); }
  function pedir() { pedido ||= requestAnimationFrame(quadro); }
  const RUMO = new T.Vector3(-1.25, 1.35, .35);                          // de onde vem a luz
  function sombrear() {
    if (modo) {
      const s = sol.shadow.camera, r = 700; sol.target.position.set(ativo.x, 0, ativo.z); sol.position.copy(sol.target.position).addScaledVector(SOL, 2500); sol.target.updateMatrixWorld();
      s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = 6000; s.updateProjectionMatrix(); sol.shadow.normalBias = 1.5; render.shadowMap.needsUpdate = true; return;
    }
    const r = Math.max(260, Math.min(3200, V.d * .62)), s = sol.shadow.camera; sol.target.position.set(V.x, 0, V.z); sol.position.set(V.x + r * RUMO.x, r * RUMO.y, V.z + r * RUMO.z); sol.target.updateMatrixWorld();
    s.left = s.bottom = -r; s.right = s.top = r; s.near = 1; s.far = r * 5; s.updateProjectionMatrix(); sol.shadow.normalBias = r / 400; render.shadowMap.needsUpdate = true;
  }
  const v3 = new T.Vector3();
  function quadro(agora) {
    pedido = 0;
    if (dedo) { const dt = agora - ultimoQuadro; ultimoQuadro = agora; if (dt > 26 && dt < 120) lentos++; else if (dt < 20) lentos = Math.max(0, lentos - 1); if (lentos > 24 && nitidez > 1) { nitidez = Math.max(1, nitidez - .3); lentos = 0; render.setPixelRatio(nitidez); render.setSize(LW, LH, false); } }   // aparelho lento: menos pontos, mesma fluidez
    if (voo) { const t = Math.min(1, (agora - voo.t0) / voo.dura), k = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; for (const c in voo.para) V[c] = voo.de[c] + (voo.para[c] - voo.de[c]) * k; V.d *= 1 + voo.sobe * Math.sin(Math.PI * k); if (t === 1) { voo = null; if (passeio) passeio.antes = agora; } pedir(); }
    else if (passeio) { if (agora > passeio.fim || !visivel) passeio = 0; else { V.az += Math.min(50, agora - passeio.antes) * .00009; passeio.antes = agora; pedir(); } }
    if (embalo && !dedos.size) { const dt = Math.min(40, Math.max(0, agora - embalo)); embalo = agora; andar(solto.x * dt, solto.y * dt); const f = Math.exp(-dt / 260); solto.x *= f; solto.y *= f; if (Math.hypot(solto.x, solto.y) < .02) embalo = 0; pedir(); }
    limpar(); const ce = Math.cos(V.el);
    cam.position.set(V.x + V.d * ce * Math.sin(V.az), V.d * Math.sin(V.el), V.z + V.d * ce * Math.cos(V.az)); const alto = Math.max(0, 1 - V.d / 1600) * 28; cam.position.y += alto; cam.lookAt(V.x, alto, V.z); cam.setViewOffset(LW, LH, 0, V.o * LH, LW, LH); cam.near = V.d / 40; cam.far = modo ? 5e4 : V.d * 9 + 4000; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    cena.fog.near = modo ? 2500 : V.d * 1.5; cena.fog.far = modo ? 14000 : V.d * 3.2 + 1200; dosar();
    if (modo) { ceu.position.copy(cam.position); astro.position.copy(cam.position).addScaledVector(SOL, 3e4); if (mudouSol) { mudouSol = false; sombrear(); } render.render(cena, cam); return; }
    clearTimeout(sombra); if (!voo && !dedos.size && !passeio && !embalo) sombra = setTimeout(() => { sombrear(); render.render(cena, cam); }, 90);
    render.render(cena, cam); etiquetas();
  }
  /* etiquetas: as mais importantes primeiro; os vizinhos se juntam em uma só; de muito perto, quem bateria em outra vira um ponto */
  let mostrados = lista;
  function agrupar() {
    const G = []; for (const p of mostrados) {
      p.junto = p.turma = null; if (p === ativo || V.d < 420) continue;
      v3.set(p.x, p.h, p.z).project(cam); if (v3.z > 1 || Math.abs(v3.x) > 1.15 || Math.abs(v3.y) > 1.15) continue; const x = (v3.x + 1) / 2 * LW, y = (1 - v3.y) / 2 * LH, g = G.find(g => Math.abs(g.x - x) < 112 && Math.abs(g.y - y) < 50);
      if (g) { g.p.turma ??= [g.p]; g.p.turma.push(p); p.junto = g.p; } else G.push({p, x, y});
    }
    for (const p of mostrados) {
      const ns = p.turma ? p.turma.flatMap(q => q.ns) : p.ns, chave = p.turma ? ns.join() : ''; p.b.classList.toggle('junto', !!p.junto); if (chave === (p.soma || '')) continue;
      p.soma = chave; p.b.classList.toggle('perto', !p.turma && p.tipo === 'bairro'); p.b.classList.toggle('velho', p.turma ? p.turma.every(q => q.velho) : p.velho); rotular(p, ns);
    }
  }
  function abrirGrupo(p) {
    const X = p.turma.map(q => q.x), Z = p.turma.map(q => q.z), x0 = Math.min(...X), x1 = Math.max(...X), z0 = Math.min(...Z), z1 = Math.max(...Z), vao = Math.hypot(x1 - x0, z1 - z0);
    escolher(null); voar({x: (x0 + x1) / 2, z: (z0 + z1) / 2, d: Math.max(400, Math.min(V.d * .55, vao * 3.2)), el: Math.max(V.el, .6)}, 700);
  }
  function etiquetas() {
    agrupar();
    const postas = [botoes].map(q => [q.offsetLeft - 8, 0, q.offsetLeft + q.offsetWidth + 8, q.offsetTop + q.offsetHeight + 8]), ordem = ativo ? [ativo, ...mostrados.filter(p => p !== ativo)] : mostrados;
    for (const p of ordem) {
      if (p.junto) continue; v3.set(p.x, p.h, p.z).project(cam); const x = (v3.x + 1) / 2 * LW, y = (1 - v3.y) / 2 * LH, longe = cam.position.distanceTo({x: p.x, y: p.h, z: p.z}) > V.d * 3;
      const some = v3.z > 1 || x < -40 || y < -10 || x > LW + 40 || y > LH + 40 || longe; p.b.style.visibility = some ? 'hidden' : 'visible'; if (some) continue;
      p.w ||= p.b.firstChild.offsetWidth; const w = p.w + 8, r = [x - w / 2, y - 46, x + w / 2, y - 6], botao = p !== ativo && postas.slice(0, 2).some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]), bate = p !== ativo && !p.turma && (postas.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]) || r[0] < 4 || r[2] > LW - 4 || r[1] < 4); if (botao && p.turma) { p.b.style.visibility = 'hidden'; continue; }
      if (!bate) postas.push(r); p.b.classList.toggle('ponto', bate); p.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; p.b.style.zIndex = p === ativo ? 9999 : bate ? 1 : 2 + (y | 0); if (bate) postas.push([x - 10, y - 10, x + 10, y + 10]);
    }
    for (const q of nomes) {
      v3.set(q.x, 0, q.z).project(cam); const x = (v3.x + 1) / 2 * LW, y = (1 - v3.y) / 2 * LH, w = (q.w ||= q.b.offsetWidth) / 2 + 6, r = [x - w, y - 12, x + w, y + 12], longe = cam.position.distanceTo({x: q.x, y: 0, z: q.z});
      const mostra = v3.z < 1 && x > w && x < LW - w && y > 14 && y < LH - 90 && (q.tipo === 1 ? longe < 3600 : q.tipo === 2 ? V.d > 1500 : V.d > 700 && longe < V.d * 2.4) && !postas.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]);
      q.b.style.opacity = mostra ? 1 : 0; if (mostra) { postas.push(r); q.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; }
    }
  }
  function voar(para, dura = 1100) {
    para = {...V, ...para}; para.az = V.az + ((para.az - V.az + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    const longe = Math.hypot(para.x - V.x, para.z - V.z); if (calmo) { Object.assign(V, para); voo = null; } else voo = {de: {...V}, para, t0: performance.now(), dura: dura + Math.min(900, longe / 8), sobe: Math.min(.8, longe / 14000)}; pedir();
  }
  const pintar = p => { if (p.torre) p.corpo.material.color.set(modo && p !== ativo ? 0x77746D : COR.vidro); p.cor.color.set(p === ativo ? modo ? COR.alvo : COR.vivo : modo ? DIA.pele : p.some ? COR.casa : p.velho ? COR.velho : COR.alvo); p.b.classList.toggle('ativo', p === ativo); };
  function escolher(p) {
    if (modo) apagar();
    const antes = ativo; ativo = p; if (antes) pintar(antes);
    passeio = 0; if (!p) { cartela.hidden = true; if (V.o) voar({o: 0}, 300); return pedir(); }
    pintar(p); const base = p.tipo === 'bairro' ? 1500 : p.tipo === 'predio' ? 430 : 520; voar({x: p.x, z: p.z, d: Math.min(V.d, base * (retrato() ? 1.4 : 1)), el: .42, o: retrato() ? .1 : 0}); passeio = calmo ? 0 : {fim: performance.now() + 26000, antes: performance.now()};
    cartela.innerHTML = `<button type="button" class="fecha" aria-label="Fechar">Fechar</button><ul>${p.ns.map(n => { const i = IMOVEIS[n]; return `<li>${foto(i)}${abre(n, `<strong>${preco(i)}</strong>${E(i.nome)}${i.m2 ? ', ' + E(i.m2) : ''}`)}</li>`; }).join('')}</ul>
      ${p.tipo === 'bairro' ? '<p>Local aproximado</p>' : p.torre ? '<button type="button" class="ver-sol">Ver o sol</button>' : ''}`;
    cartela.hidden = false;
  }
  cartela.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) abrirFicha(+b.dataset.n); else if (e.target.closest('.ver-sol')) acender(); else if (e.target.closest('.fecha')) escolher(null); });

  /* sol: o prédio escolhido na luz de hoje, hora por hora. As alturas são estimadas, por isso o aviso */
  const DIA = {pele: 0xDAD6CE, chao: {[-9]: 0x8D8B80, [-8]: 0x5E8494, [-7.5]: 0xD8C7A0, [-7]: 0x6E6C68}}, SOL = new T.Vector3(0, 1, 0), LADOS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
  let hora = 9;
  const lado = (x, z) => LADOS[Math.round((Math.atan2(x, -z) * 180 / Math.PI + 360) / 45) % 8];
  /* posição do sol em São Luís (relógio de Brasília, meridiano 45): x é leste, z é sul */
  function posicao(h, dia = new Date()) {
    const N = (Date.UTC(dia.getFullYear(), dia.getMonth(), dia.getDate()) - Date.UTC(dia.getFullYear(), 0, 0)) / 864e5, b = (N - 81) * 2 * Math.PI / 364, eq = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
    const de = -.4091 * Math.cos((N + 10) * 2 * Math.PI / 365.25), la = LA * Math.PI / 180, H = (h - 12 + (4 * (LO + 45) + eq) / 60) * Math.PI / 12;
    return [-Math.cos(de) * Math.sin(H), Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(H), -(Math.cos(la) * Math.sin(de) - Math.sin(la) * Math.cos(de) * Math.cos(H))];
  }
  const ceu = new T.Mesh(new T.SphereGeometry(35000, 24, 48), new T.MeshBasicMaterial({vertexColors: true, side: T.BackSide, fog: false, depthTest: false, depthWrite: false})), cp = ceu.geometry.attributes.position; ceu.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(cp.count * 3), 3));
  const brilho = document.createElement('canvas'); brilho.width = brilho.height = 128; { const g = brilho.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.13, '#fff'); r.addColorStop(.17, '#fff6'); r.addColorStop(1, '#fff0'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }
  const astro = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(brilho), fog: false, depthTest: false, depthWrite: false, transparent: false, blending: T.AdditiveBlending})); astro.scale.setScalar(4800); ceu.renderOrder = -20; astro.renderOrder = -19; ceu.frustumCulled = false; ceu.visible = astro.visible = false; cena.add(ceu, astro);
  const luz = document.createElement('div'); luz.className = 'luz'; luz.hidden = true; luz.setAttribute('role', 'group'); luz.setAttribute('aria-label', 'Sol no prédio');
  luz.innerHTML = `<div class="linha"><output></output><button type="button">Voltar</button></div><div class="trilha"><input type="range" min="6.5" max="17.5" step=".25" aria-label="Hora do dia"></div><p></p>`; caixa.append(luz);
  const regua = luz.querySelector('input'), dito = luz.querySelector('output');
  function avisar() { luz.querySelector('p').textContent = prontas ? 'Simulação com alturas aproximadas' : 'Carregando os prédios vizinhos'; }
  function dizer() {
    const t = `${Math.floor(hora)}h${hora % 1 ? String(hora % 1 * 60).padStart(2, '0') : ''}, ${SOL.y > .94 ? 'sol a pino' : 'sol do lado ' + lado(SOL.x, SOL.z)}`;
    if (dito.textContent !== t) { dito.textContent = t; regua.setAttribute('aria-valuetext', t); } luz.querySelector('.trilha').style.setProperty('--b', (regua.value - regua.min) / (regua.max - regua.min || 1) * 100 + '%');
  }
  function iluminar() {
    const [x, y, z] = posicao(hora); SOL.set(x, Math.max(.03, y), z).normalize(); const baixo = Math.max(0, 1 - SOL.y / .5) ** 1.6, c = new T.Color(), alto = new T.Color(0x5F93BE).lerp(new T.Color(0x6F86A8), baixo), beira = new T.Color(0xC9DAE4).lerp(new T.Color(0xF0C79C), baixo), a = ceu.geometry.attributes.color;
    for (let i = 0; i < cp.count; i++) { c.copy(beira).lerp(alto, Math.max(0, cp.getY(i) / 35000) ** .55); a.setXYZ(i, c.r, c.g, c.b); } a.needsUpdate = true;
    cena.fog.color.copy(beira); sol.color.set(0xffffff).lerp(new T.Color(0xFFAE62), baixo); sol.intensity = 3.4 * Math.min(1, .45 + SOL.y * 1.6); ceuLuz.intensity = .95; mudouSol = true;
  }
  function trocarCor(dia) {
    for (const o of cena.children) { if (!o.isMesh) continue; if (o.renderOrder === -6) o.visible = !dia && !lista.find(p => p.corpo === o)?.some; const cor = DIA.chao[o.renderOrder]; if (cor !== undefined) { o.noite ??= o.material.color.getHex(); o.material.color.set(dia ? cor : o.noite); } }
    for (const mat of [pele, claro]) mat.color.set(dia ? DIA.pele : COR.casa); ceu.visible = astro.visible = dia; for (const p of lista) if (p.tipo !== 'bairro') pintar(p);
  }
  function acender() {
    const p = ativo; if (modo || !p?.torre) return; modo = true; passeio = 0; embalo = 0; hora = regua.value = 9; cartela.hidden = true; luz.hidden = false; caixa.classList.add('dia'); trocarCor(true); avisar();
    voar({x: p.x, z: p.z, d: 400 * (retrato() ? 1.25 : 1), el: .4, o: retrato() ? .09 : .06}); iluminar(); dizer();
  }
  function apagar() { modo = false; luz.hidden = true; caixa.classList.remove('dia'); trocarCor(false); cena.fog.color.set(COR.fundo); sol.color.set(0xffffff); sol.intensity = 2.35; ceuLuz.intensity = 1.6; }
  function virar(dx, dy) { V.az -= dx * .006; V.el += dy * .004; }
  regua.addEventListener('input', () => { hora = +regua.value; iluminar(); dizer(); pedir(); });
  luz.addEventListener('click', e => { const b = e.target.closest('button'); if (b) escolher(ativo); }); luz.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); escolher(ativo); tela.focus(); } });

  /* tela cheia e zoom */
  const cheio = caixa.querySelector('[value=cheio]'), alternar = liga => { caixa.classList.toggle('cheia', liga); document.documentElement.style.overflow = liga ? 'hidden' : ''; cheio.setAttribute('aria-pressed', liga); cheio.setAttribute('aria-label', liga ? 'Sair da tela cheia' : 'Tela cheia'); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && caixa.classList.contains('cheia') && !document.querySelector('dialog[open]')) alternar(false); });
  caixa.querySelector('.lupa').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b === cheio) return alternar(!caixa.classList.contains('cheia')); passeio = 0; const agora = voo ? {...V, ...voo.para} : V, d = k => Math.max(limites.d[0], Math.min(limites.d[1], agora.d * k));
    voar({...agora, ...{mais: {d: d(.55)}, menos: {d: d(1.8)}}[b.value]}, 450);
  });

  /* um dedo (ou o mouse) passeia; dois dedos dão zoom, giram e inclinam; botão direito gira e inclina */
  const dedos = new Map(); let andou = 0, passo2 = 0, solto = {x: 0, y: 0, t: 0}, toque = 0;
  const andar = (dx, dy) => { if (modo) return virar(dx, dy); const m = V.d * 2 * Math.tan(cam.fov * Math.PI / 360) / LH, s = Math.sin(V.az), c = Math.cos(V.az), f = dy * m / Math.sin(V.el); V.x -= dx * m * c + f * s; V.z -= -dx * m * s + f * c; };
  const escuta = (ev, f) => { for (const q of [tela, pinos]) q.addEventListener(ev, f); };   // o arrasto pode começar em cima de um preço
  escuta('pointerdown', e => { voo = null; passeio = 0; embalo = 0; solto = {x: 0, y: 0, t: e.timeStamp}; dedos.set(e.pointerId, [e.clientX, e.clientY]); if (dedos.size > 1) toque = 0; andou = dedos.size > 1 ? 99 : 0; passo2 = 0; if (e.target === tela) tela.setPointerCapture(e.pointerId); });
  escuta('pointermove', e => {
    const a = dedos.get(e.pointerId); if (!a) return; const dx = e.clientX - a[0], dy = e.clientY - a[1]; andou += Math.abs(dx) + Math.abs(dy);
    if (andou > 8 && e.pointerType === 'mouse' && !tela.hasPointerCapture(e.pointerId)) tela.setPointerCapture(e.pointerId);
    if (dedos.size === 1) { if (e.pointerType === 'mouse' && (e.buttons & 2 || e.shiftKey)) { V.az -= dx * .006; V.el += dy * .004; } else { andar(dx, dy); const dt = Math.max(1, e.timeStamp - solto.t); solto = {x: solto.x * .6 + dx / dt * .4, y: solto.y * .6 + dy / dt * .4, t: e.timeStamp}; } }
    else { const b = [...dedos].find(([k]) => k !== e.pointerId)[1], l0 = Math.hypot(a[0] - b[0], a[1] - b[1]), l1 = Math.hypot(e.clientX - b[0], e.clientY - b[1]); V.d *= Math.max(.8, Math.min(1.25, l0 / Math.max(1, l1))); const g = Math.atan2(e.clientY - b[1], e.clientX - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]);
      const junto = passo2 && Math.sign(passo2) === Math.sign(dy) && Math.abs(dy) > Math.abs(dx) * 1.5 && Math.abs(b[1] - a[1]) < Math.abs(b[0] - a[0]) * .8; passo2 = dy || passo2;   // os dois dedos lado a lado, subindo ou descendo juntos: inclina
      if (junto) V.el += dy * .0022; else { V.az += Math.atan2(Math.sin(g), Math.cos(g)); andar(dx / 2, dy / 2); } }
    dedos.set(e.pointerId, [e.clientX, e.clientY]); pedir();
  });
  const raio = new T.Raycaster(), solta = e => {
    if (!dedos.delete(e.pointerId)) return; pedir();
    if (!dedos.size && andou > 12 && e.timeStamp - solto.t < 60 && Math.hypot(solto.x, solto.y) > .15 && !calmo) embalo = performance.now(); if (e.type !== 'pointerup' || andou > 8 || e.button === 2 || e.target !== tela || modo) return;
    if (e.pointerType !== 'mouse' && e.timeStamp - toque < 300) { toque = 0; return voar({d: Math.max(limites.d[0], V.d * .5)}, 350); }   // dois toques: aproxima
    toque = e.timeStamp; const q = tela.getBoundingClientRect(); raio.setFromCamera(new T.Vector2((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2), cam); const t = raio.intersectObjects(mostrados.map(p => p.corpo))[0]; escolher(t ? lista.find(p => p.corpo === t.object) : null);
  };
  escuta('pointerup', solta); escuta('pointercancel', solta); pinos.addEventListener('click', e => { if (andou > 8) { e.stopPropagation(); e.preventDefault(); } }, true);
  escuta('contextmenu', e => e.preventDefault()); for (const q of [tela, pinos]) q.addEventListener('touchmove', e => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, {passive: false});
  tela.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey ) return; e.preventDefault(); voo = null; passeio = 0; V.d *= Math.exp(e.deltaY * .002); pedir(); }, {passive: false});

  /* só gasta bateria quando o mapa está na tela */
  let visivel = true; new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) pedir(); }).observe(caixa);
  tela.tabIndex = 0; tela.setAttribute('role', 'application'); tela.setAttribute('aria-label', 'Mapa 3D de São Luís. Setas andam, mais e menos aproximam, Q e E giram, R e F inclinam');
  tela.addEventListener('keydown', e => {
    const k = {ArrowLeft: () => andar(60, 0), ArrowRight: () => andar(-60, 0), ArrowUp: () => andar(0, 60), ArrowDown: () => andar(0, -60), '+': () => V.d *= .85, '=': () => V.d *= .85, '-': () => V.d *= 1.18, q: () => V.az -= .12, e: () => V.az += .12, r: () => V.el += .08, f: () => V.el -= .08, Escape: () => escolher(modo ? ativo : null)}[e.key];
    if (!k || e.ctrlKey || e.metaKey) return; e.preventDefault(); voo = null; passeio = 0; k(); pedir();
  });

  function medir() { const w = caixa.clientWidth, h = caixa.clientHeight; if (!w || w === LW && h === LH) return; LW = w; LH = h; render.setSize(w, h, false); cam.aspect = w / h; pedir(); }
  medir(); Object.assign(V, vista(GERAL));
  new ResizeObserver(medir).observe(caixa); sombrear(); quadro(performance.now()); caixa.classList.add('pronto');
  /* o mapa mostra só o que passou na busca; quem ficou de fora volta para o cinza */
  function filtrar(quais) {
    for (const p of lista) { p.ns = quais ? p.todos.filter(n => quais.has(n)) : p.todos; p.some = !p.ns.length; p.b.classList.toggle('some', p.some); p.soma = ''; p.turma = p.junto = null; p.b.classList.remove('junto'); p.b.classList.toggle('velho', p.velho); p.b.classList.toggle('perto', p.tipo === 'bairro'); if (p.tipo === 'bairro') p.corpo.visible = !p.some; if (!p.some) rotular(p); if (p !== ativo) pintar(p); }
    mostrados = lista.filter(p => !p.some); if (ativo?.some) escolher(null); pedir();
  }
  const irPara = n => { let p = lista.find(p => p.todos.includes(n)); if (p?.some || p && !p.ns.includes(n)) filtrar(null); if (p) escolher(p); return !!p; };
  return {casas, filtrar, irPara, sol: n => { if (irPara(n) && ativo.torre) acender(); }, V, lista, escolher, info: render.info, quadras};
}
