// Mesa de dev 3D da seção "Como eu trabalho". Um único número (u) sai da rolagem e comanda câmera e objetos:
// 0 = chegada, 1 = Entender, 2 = Criar, 3 = Testar.
const secao = document.getElementById('processo');
const palco = secao.querySelector('.processo__palco');
const cena = secao.querySelector('.processo__cena');
const canvas = cena.querySelector('canvas');
const cards = [...secao.querySelectorAll('.processo__item')];
const header = document.querySelector('.header');
const ROLAGEM = 'processo--rolagem', VIVO = 'processo--vivo', ATIVO = 'is-ativo';

// cena parada no quadro final: movimento reduzido ou tela baixa demais para fixar a cena
const reduzido = matchMedia('(prefers-reduced-motion: reduce)');
const baixa = matchMedia('(max-height: 559px)');
const estatico = () => reduzido.matches || baixa.matches;
const celular = matchMedia('(max-width: 1000px)');
const fino = matchMedia('(pointer: fine)').matches;
const U_FIM = 3.2;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const faixa = (u, a, b) => clamp((u - a) / (b - a));
const suave = t => t * t * (3 - 2 * t);
const mola = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

const desligar = () => secao.classList.remove(VIVO, ROLAGEM);

// Se algo falhar, a imagem estática que já está no HTML continua lá.
async function iniciar() {
  let estaticoAtual = !secao.classList.contains(ROLAGEM);
  const THREE = await import('../vendor/three/three.module.min.js');
  const { RoundedBoxGeometry } = await import('../vendor/three/RoundedBoxGeometry.js');
  const fontes = Promise.all(['600 40px Inter', '800 40px Inter', 'italic 600 40px "Source Serif 4"']
    .map(f => document.fonts.load(f))).catch(() => {});
  await Promise.race([fontes, new Promise(r => setTimeout(r, 1500))]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = !celular.matches;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const FOV = 26;
  const camera = new THREE.PerspectiveCamera(FOV, 1, .1, 100);

  scene.add(new THREE.HemisphereLight('#ffffff', '#cdb0e8', 2.0));
  const sol = new THREE.DirectionalLight('#fff3ea', 1.4);
  sol.position.set(-4, 8, 5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 });
  sol.shadow.radius = 9;
  sol.shadow.intensity = .5;
  sol.shadow.bias = -.0004;
  sol.shadow.normalBias = .02;
  const contraluz = new THREE.DirectionalLight('#a855f7', .5);
  contraluz.position.set(5, 3, -6);
  scene.add(sol, contraluz);

  // ---------- ajudantes ----------
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, metalness: 0, ...o });
  function add(geo, material, x = 0, y = 0, z = 0, pai = scene) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  }
  const caixa = (w, h, d, r = .06, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - .001));
  const cil = (a, b, h, s = 40) => new THREE.CylinderGeometry(a, b, h, s);
  const toro = (r, t, arco) => new THREE.TorusGeometry(r, t, 10, 32, arco);

  // esc: o canvas tem w*esc de largura, mas o desenho continua em coordenadas w x h
  function textura(w, h, desenha, esc = 1) {
    let ultimo = [];
    const c = document.createElement('canvas');
    c.width = w * esc;
    c.height = h * esc;
    const g = c.getContext('2d');
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.redesenhar = (...args) => { ultimo = args; g.setTransform(esc, 0, 0, esc, 0, 0); g.clearRect(0, 0, w, h); desenha(g, ...args); t.needsUpdate = true; };
    // o tamanho do canvas muda, então a textura da GPU precisa ser recriada
    t.escalar = n => { esc = n; c.width = w * n; c.height = h * n; t.dispose(); t.redesenhar(...ultimo); };
    return t;
  }
  function placa(map, w, h, pai) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true }));
    pai.add(m);
    return m;
  }
  const mancha = textura(128, 128, g => {
    const grad = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    grad.addColorStop(0, 'rgba(76,15,134,.28)');
    grad.addColorStop(1, 'rgba(76,15,134,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  });
  mancha.redesenhar();
  function sombraSuave(w, d, x, y, z) {
    const m = placa(mancha, w, d, scene);
    m.material.depthWrite = false;
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
  }

  // ---------- chão e mesa ----------
  sombraSuave(10.2, 5.8, 0, -2.11, 0);
  add(caixa(8, .26, 3.8, .12), mat('#ecd9f8'), 0, -.13, 0);
  add(caixa(7.6, .12, 3.4, .05), mat('#c1a7d6'), 0, -.31, 0);
  for (const x of [-3.45, 3.45]) for (const z of [-1.55, 1.55]) {
    add(cil(.15, .11, 1.75), mat('#8a2be2'), x, -1.22, z).rotation.z = x > 0 ? .06 : -.06;
    sombraSuave(.9, .9, x * 1.02, -2.1, z);
  }
  sombraSuave(1.5, 1.0, 0, .004, -1.36);
  sombraSuave(1.1, 1.0, -2.12, .004, -1.04);
  sombraSuave(1.1, 1.0, 2.12, .004, -1.04);
  sombraSuave(2.1, 2.3, -2.2, .004, .82);
  sombraSuave(1.1, 1.1, 2.95, .004, .9);
  sombraSuave(1.4, 1.4, -3.45, .004, -.3);

  // ---------- desk mat, teclado e mouse ----------
  add(caixa(3.4, .012, 1.35, .005), mat('#c1a7d6'), .45, .006, .9);
  sombraSuave(2.5, 1.1, .05, .014, .85);
  sombraSuave(.6, .8, 1.6, .014, .9);
  add(caixa(2.15, .08, .78, .03), mat('#fbf8fe'), .05, .052, .85);
  const teclas = new THREE.InstancedMesh(caixa(.14, .03, .13, .012, 1), mat('#3a2355'), 60);
  const matriz = new THREE.Matrix4();
  for (let i = 0; i < 60; i++) teclas.setMatrixAt(i, matriz.makeTranslation(-.874 + (i % 12) * .168, .107, .56 + Math.floor(i / 12) * .145));
  teclas.receiveShadow = true;
  scene.add(teclas);
  add(caixa(.3, .1, .48, .05), mat('#fbf8fe'), 1.6, .062, .9).rotation.y = -.08;

  // ---------- telas ----------
  const esc = cheia => celular.matches ? cheia : 1;
  const K = '#c084fc', S = '#ffd77c', T = '#f5edff', F = '#7fe0d2', MONO = 'Consolas, ui-monospace, monospace';
  const codigo = [
    [[K, 'public class '], [F, 'Nathiely'], [T, ' {']],
    [[K, '  String '], [T, 'cidade = '], [S, '"Limeira, SP"'], [T, ';']],
    [[K, '  String[] '], [T, 'stack = {']],
    [[S, '    "Java"'], [T, ', '], [S, '"Spring"'], [T, ', '], [S, '"MySQL"']],
    [[T, '  };']],
    [],
    [[K, '  String '], [F, 'entregar'], [T, '('], [K, 'String '], [T, 'ideia) {']],
    [[K, '    return '], [S, '"solução"'], [T, ';']],
    [[T, '  }']],
    [[T, '}']],
  ];
  const totalLetras = codigo.flat().reduce((n, [, s]) => n + s.length, 0);

  // fundo + barra do topo, iguais nas três telas (proporção da barra segue a largura)
  const telaTexto = (nome, w, h, esc, corpo) => textura(w, h, (g, ...args) => {
    const k = w / 1280;
    g.textAlign = 'left';
    g.fillStyle = '#1e0934'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2c1248'; g.fillRect(0, 0, w, 84 * k);
    ['#c084fc', '#a855f7', '#7e22ce'].forEach((c, i) => {
      g.fillStyle = c; g.beginPath(); g.arc((44 + i * 40) * k, 42 * k, 11 * k, 0, 7); g.fill();
    });
    g.font = `600 ${32 * k}px ${MONO}`;
    g.fillStyle = '#d9c8ea'; g.fillText(nome, 200 * k, 54 * k);
    corpo(g, ...args);
  }, esc);

  // maxWidth: com fonte mais larga que a Consolas o texto encolhe em vez de sair da tela; devolve o avanço em x
  const escrever = (g, s, x, y, fim) => {
    const lim = Math.max(1, fim - x);
    g.fillText(s, x, y, lim);
    return Math.min(g.measureText(s).width, lim);
  };
  const tarefas = ['- [ ] quem vai usar?', '- [ ] qual problema resolve?', '- [ ] como saber se deu certo?'];
  const telaEsq = telaTexto('ideia.md', 1024, 576, esc(.5), (g, n, ok) => {
    g.font = `600 46px ${MONO}`;
    for (let i = 0; i < n; i++) {
      const y = 150 + i * 78;
      if (i === 0) { g.fillStyle = K; escrever(g, '# objetivos', 56, y, 968); continue; }
      const [ini, fim] = [tarefas[i - 1].slice(0, 3), tarefas[i - 1].slice(5)];
      let x = 56;
      for (const [cor, s] of [['#8a7aa3', ini], [ok ? '#4ade80' : '#8a7aa3', ok ? 'x' : ' '], ['#8a7aa3', ']'], [T, fim]]) {
        g.fillStyle = cor; x += escrever(g, s, x, y, 968);
      }
    }
  });

  const telaCentro = telaTexto('Nathiely.java', 1280, 720, esc(.75), (g, letras, cursor, ok) => {
    if (letras < 0) return;
    g.font = `600 52px ${MONO}`;
    let resta = letras;
    for (let i = 0; i < codigo.length; i++) {
      const y = 150 + i * 58;
      let x = 144;
      g.fillStyle = '#8a7aa3'; g.textAlign = 'right'; g.fillText(i + 1, 104, y); g.textAlign = 'left';
      for (const [cor, s] of codigo[i]) {
        const parte = s.slice(0, resta);
        resta -= parte.length;
        g.fillStyle = cor;
        x += escrever(g, parte, x, y, 1224);
      }
      if (resta <= 0) { if (cursor) { g.fillStyle = K; g.fillRect(x + 4, y - 40, 24, 52); } break; }
    }
    if (ok) { g.font = `600 44px ${MONO}`; g.fillStyle = '#4ade80'; g.fillText('✓', 40, 150 + 6 * 58); }
  });

  // etapa 0 apagada, 1 prompt, 2 rodando, 3 passou
  const telaDir = telaTexto('terminal', 1024, 576, esc(.5), (g, etapa) => {
    if (etapa < 1) return;
    g.font = `600 60px ${MONO}`;
    if (etapa === 1) {
      g.fillStyle = '#8a7aa3'; g.fillText('$ ', 56, 190);
      g.fillStyle = K; g.fillRect(56 + g.measureText('$ ').width + 4, 190 - 46, 28, 56);
      return;
    }
    g.font = `600 56px ${MONO}`;
    g.fillStyle = '#ecd9f8'; escrever(g, '▶ rodando testes…', 56, 200, 968);
    if (etapa > 2) { g.font = `600 72px ${MONO}`; g.fillStyle = '#4ade80'; escrever(g, '✓ 3/3 testes passaram', 56, 316, 968); }
  });

  // painel + tela + coluna (no verso do painel) + base; tudo filho de um grupo para girar junto
  function monitor(pos, giro, [pw, ph, pd, pr], tela, [tw, th], [cw, ch, cd, cy, cz], [bw, bd, by, bz]) {
    const g = new THREE.Group();
    g.position.set(...pos);
    g.rotation.y = giro;
    scene.add(g);
    add(caixa(pw, ph, pd, pr), mat('#d8bcf6', { roughness: .7 }), 0, 0, 0, g);
    const plano = placa(tela, tw, th, g);
    plano.material.transparent = false;
    plano.position.z = pd / 2 + .003;
    add(caixa(cw, ch, cd, .02, 1), mat('#c1a7d6'), 0, cy, cz, g);
    add(caixa(bw, .05, bd, .025), mat('#c1a7d6'), 0, by, bz, g);
    return { g, tela: plano };
  }
  const centro = monitor([0, 1.15, -1.3], 0, [2.5, 1.45, .07, .04], telaCentro, [2.38, 1.34], [.14, 1.15, .06, -.525, -.065], [.9, .55, -1.125, -.06]);
  const esq = monitor([-2.09, 1.12, -.97], .4, [1.7, 1, .06, .035], telaEsq, [1.62, .91], [.12, .95, .06, -.595, -.06], [.75, .5, -1.095, -.08]);
  const dir = monitor([2.09, 1.12, -.97], -.4, [1.7, 1, .06, .035], telaDir, [1.62, .91], [.12, .95, .06, -.595, -.06], [.75, .5, -1.095, -.08]);
  const escalasTela = [[telaEsq, .5], [telaCentro, .75], [telaDir, .5]];
  const telas = [[esq.tela, .3, .5], [centro.tela, 1.2, 1.55], [dir.tela, 2.05, 2.3]];
  const brilho = new THREE.PointLight('#a855f7', 0, 3);
  brilho.position.set(0, 1, -.9);
  scene.add(brilho);

  // ---------- caderno e lápis ----------
  const caderno = new THREE.Group();
  caderno.position.set(-2.2, 0, .82);
  caderno.rotation.y = .2;
  scene.add(caderno);
  add(caixa(1.4, .08, 1.75, .03), mat('#4c0f86'), 0, .04, 0, caderno);
  add(caixa(1.28, .06, 1.65, .01), mat('#ffffff'), .02, .085, 0, caderno);
  const ret = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
  const tracos = [
    ret(60, 150, 480, 80), ret(60, 265, 225, 200), ret(315, 265, 225, 200),
    [[60, 525], [540, 525]], [[60, 575], [540, 575]], [[60, 625], [330, 625]], ret(60, 670, 200, 70),
  ];
  const trechos = tracos.flatMap(p => p.slice(1).map((b, i) => [p[i], b]));
  const comprimento = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const totalTraco = trechos.reduce((n, t) => n + comprimento(t), 0);
  function pontoDoTraco(q) {
    let resta = q * totalTraco;
    for (const t of trechos) {
      const [a, b] = t, c = comprimento(t);
      if (resta <= c) return [a[0] + (b[0] - a[0]) * resta / c, a[1] + (b[1] - a[1]) * resta / c];
      resta -= c;
    }
    return trechos.at(-1)[1];
  }
  const rascunho = textura(600, 780, (g, q) => {
    g.lineWidth = 9; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#8a2be2';
    g.globalAlpha = clamp(q * 8);
    g.font = 'italic 600 62px "Source Serif 4", Georgia, serif';
    g.fillStyle = '#4c0f86'; g.fillText('rascunho', 60, 100);
    g.globalAlpha = 1;
    let resta = q * totalTraco;
    for (const t of trechos) {
      if (resta <= 0) break;
      const [a, b] = t, f = Math.min(1, resta / comprimento(t));
      g.beginPath(); g.moveTo(...a); g.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); g.stroke();
      resta -= comprimento(t);
    }
  });
  const folha = placa(rascunho, 1.18, 1.53, caderno);
  folha.rotation.x = -Math.PI / 2;
  folha.position.set(.02, .119, 0);

  const lapis = new THREE.Group();
  lapis.position.set(.74, .14, .2);
  lapis.rotation.y = -.12;
  caderno.add(lapis);
  add(cil(.055, .055, 1.25, 6), mat('#f59e0b'), 0, 0, 0, lapis).rotation.x = Math.PI / 2;
  add(cil(0, .055, .17, 6), mat('#f1d2a8'), 0, 0, .71, lapis).rotation.x = Math.PI / 2;
  add(cil(.058, .058, .13, 20), mat('#c084fc'), 0, 0, -.69, lapis).rotation.x = Math.PI / 2;

  const repousoPos = lapis.position.clone(), repousoGiro = lapis.quaternion.clone();
  const direcao = new THREE.Vector3(-.5, -.7, -.5).normalize(); // da borracha para a ponta, ao escrever
  const escritaGiro = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), direcao);
  const escritaPos = new THREE.Vector3();

  // ---------- post-it (colado em pé na borda de cima do monitor esquerdo) ----------
  const postit = new THREE.Group();
  postit.position.set(.42, .74, .04);
  postit.rotation.z = -.05;
  esq.g.add(postit);
  add(caixa(.6, .54, .03, .015), mat('#ffd77c', { emissive: '#ffd77c', emissiveIntensity: .25 }), 0, 0, 0, postit);
  const recado = textura(560, 490, (g, ok) => {
    g.textAlign = 'center';
    g.font = 'italic 600 100px "Source Serif 4", Georgia, serif';
    g.fillStyle = '#1b1030'; g.fillText('ideias', 280, 150); g.fillText('soluções', 280, 390);
    g.font = '800 90px Inter, sans-serif'; g.fillStyle = '#6100b4'; g.fillText('↓', 280, 270);
    if (ok) { g.fillStyle = '#15803d'; g.fillText('✓', 480, 100); }
  });
  placa(recado, .58, .521, postit).position.z = .017;

  // ---------- caneca ----------
  const caneca = new THREE.Group();
  caneca.position.set(2.95, 0, .9);
  scene.add(caneca);
  const roxo = mat('#6100b4', { roughness: .6 });
  add(cil(.33, .3, .66), roxo, 0, .33, 0, caneca);
  add(toro(.3, .03), roxo, 0, .66, 0, caneca).rotation.x = Math.PI / 2;
  add(cil(.29, .29, .012), mat('#4a2a1e', { roughness: .5 }), 0, .668, 0, caneca);
  add(toro(.19, .055, Math.PI), roxo, .31, .34, 0, caneca).rotation.z = -Math.PI / 2;
  const marca = textura(256, 256, g => {
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 150px Inter, sans-serif';
    g.fillText('N.', 128, 182);
  });
  marca.redesenhar();
  const rotulo = new THREE.Mesh(
    new THREE.CylinderGeometry(.335, .32, .46, 32, 1, true, -.7, 1.4),
    new THREE.MeshStandardMaterial({ map: marca, transparent: true, roughness: .6 }));
  rotulo.position.y = .34;
  caneca.add(rotulo);
  const vapores = [[-.1, .7, 0], [.09, .9, 2]].map(([dx, h, fase]) => {
    const pontos = Array.from({ length: 16 }, (_, i) => {
      const t = i / 15;
      return new THREE.Vector3(dx + Math.sin(t * 6 + fase) * .07 * (.4 + t), .76 + t * h, 0);
    });
    const v = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 32, .026, 6),
      new THREE.MeshBasicMaterial({ color: '#b794dc', transparent: true, depthWrite: false }));
    caneca.add(v);
    return v;
  });

  // ---------- planta ----------
  const planta = new THREE.Group();
  planta.position.set(-3.45, 0, -.3);
  planta.rotation.y = 1.57; // folhas abertas para frente e para trás, longe do monitor esquerdo
  scene.add(planta);
  add(cil(.42, .3, .55), mat('#8a2be2'), 0, .275, 0, planta);
  add(cil(.455, .455, .11), mat('#8a2be2'), 0, .55, 0, planta);
  add(cil(.39, .39, .02), mat('#3b2430'), 0, .61, 0, planta);
  const copa = new THREE.Group();
  copa.position.y = .6;
  planta.add(copa);
  const gota = new THREE.SphereGeometry(1, 16, 10);
  const folhas = [[0, 1.55, 0, .02, 0], [-.34, 1.28, .1, .55, .3], [.36, 1.33, .05, -.55, -.2], [-.2, 1.12, .3, .85, 1.1], [.24, 1.05, .3, -.9, -1], [-.05, 1.35, -.3, .15, 0], [.3, 1, -.2, -1, .6]]
    .map(([x, y, z, rz, ry], i) => {
      const g = new THREE.Group();
      g.position.set(x * .9, y - .6, z);
      g.rotation.set(z * .9, ry, rz);
      copa.add(g);
      add(gota, mat(i % 2 ? '#2f9e73' : '#47b98a'), 0, 0, 0, g).scale.set(.19, .42, .06);
      const haste = add(cil(.018, .018, y - .55, 8), mat('#2f8f66'), x * .45, (y + .6) / 2 - .68, z * .5, copa);
      haste.rotation.z = -x * .9 / (y - .5);
      haste.rotation.x = z / (y - .5);
      return { g, rz };
    });

  // ---------- câmera ----------
  // w/h = largura e altura (em unidades da cena) que precisam caber no quadro;
  // de/ate = trecho de u em que a câmera sai do plano anterior e chega neste;
  // cel = o que muda no celular.
  const planos = [
    { az: -35, el: 30, alvo: [0, -.15, -.15], w: 9.8, h: 5.8 },
    { az: -12, el: 44, alvo: [-2.5, .7, -.05], w: 3.5, h: 4.3, de: .05, ate: .85 }, // Entender
    { az: 4, el: 12, alvo: [0, 1.12, -1.25], w: 2.85, h: 1.9, de: 1.05, ate: 1.85, cel: { w: 2.6, h: 1.7, el: 8 } }, // Criar
    { az: -8, el: 12, alvo: [2.02, 1.1, -.92], w: 2.1, h: 1.5, de: 2.15, ate: 2.5, cel: { w: 1.9 } }, // Testar perto
    { az: 32, el: 29, alvo: [0, -.15, -.15], w: 9.6, h: 5.6, de: 2.8, ate: 3.2 }, // mesa inteira
  ];
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  // com a mesa deslocada para a direita, ela só pode usar esta fração da largura do canvas
  const distancia = p => Math.max(p.h / 2 / tan, p.w / 2 / (tan * camera.aspect * (camera.view?.enabled ? .56 : 1)));
  const mistura = THREE.MathUtils.lerp;
  const alvo = new THREE.Vector3();
  function posicionarCamera(u, mx, my) {
    const lista = celular.matches ? planos.map(p => ({ ...p, ...p.cel })) : planos;
    let { az, el } = lista[0];
    let [x, y, z] = lista[0].alvo;
    let d = distancia(lista[0]);
    for (const p of lista.slice(1)) {
      const t = suave(faixa(u, p.de, p.ate));
      az = mistura(az, p.az, t); el = mistura(el, p.el, t); d = mistura(d, distancia(p), t);
      x = mistura(x, p.alvo[0], t); y = mistura(y, p.alvo[1], t); z = mistura(z, p.alvo[2], t);
    }
    az += (u - 1.6) * 5; // deriva contínua: a câmera nunca para de girar com a rolagem
    const a = THREE.MathUtils.degToRad(az + mx * 4), e = THREE.MathUtils.degToRad(el + my * 2);
    alvo.set(x, y, z);
    camera.position.set(x + d * Math.cos(e) * Math.sin(a), y + d * Math.sin(e), z + d * Math.cos(e) * Math.cos(a));
    camera.lookAt(alvo);
  }

  // ---------- estado que depende de u ----------
  let tracoAntes = -1, esqAntes = '', centroAntes = '', dirAntes = -1, okAntes = null, festa = -9, relogio = 0;
  function aplicar(u) {
    const qBruto = faixa(u, .45, 1.05);
    const q = Math.round(qBruto * 100) / 100;
    if (q !== tracoAntes) rascunho.redesenhar(tracoAntes = q);
    const [tx, ty] = pontoDoTraco(qBruto);
    // .795 = distância do centro do lápis até a ponta
    escritaPos.set(.02 + (tx / 600 - .5) * 1.18, .12, (ty / 780 - .5) * 1.53).addScaledVector(direcao, -.795);
    const escrevendo = suave(faixa(u, .35, .45)) * (1 - suave(faixa(u, 1.05, 1.2)));
    lapis.position.lerpVectors(repousoPos, escritaPos, escrevendo);
    lapis.quaternion.slerpQuaternions(repousoGiro, escritaGiro, escrevendo);

    const some = suave(faixa(u, 1.4, 1.6)) - suave(faixa(u, 2.8, 3)); // só volta quando a câmera abre, senão aparece cortado no close
    postit.scale.setScalar((.6 + .4 * mola(faixa(u, .85, 1.15))) * (1 - some));
    postit.visible = some < .999;
    // apagada = 30% da cor, nunca preto puro
    for (const [t, a, b] of telas) t.material.color.setScalar(.3 + .7 * suave(faixa(u, a, b)));
    brilho.intensity = 1.2 * suave(faixa(u, 1.2, 1.55));

    const ok = u >= 2.65;
    const etapa = ok ? 3 : u >= 2.45 ? 2 : u >= 2.05 ? 1 : 0;
    const linhas = u <= .45 ? 0 : Math.min(4, Math.floor(qBruto * 4 + 1e-9) + 1);
    const letras = u < 1.45 ? -1 : Math.round(totalLetras * faixa(u, 1.45, 2.05));
    const chaveEsq = linhas + (ok ? 'x' : '');
    if (chaveEsq !== esqAntes) telaEsq.redesenhar(linhas, ok), esqAntes = chaveEsq;
    const chaveCentro = `${letras}|${etapa < 2}|${ok}`;
    if (chaveCentro !== centroAntes) telaCentro.redesenhar(letras, etapa < 2, ok), centroAntes = chaveCentro;
    if (etapa !== dirAntes) {
      if (etapa === 3 && dirAntes >= 0 && dirAntes < 3) festa = relogio;
      telaDir.redesenhar(dirAntes = etapa);
    }
    if (ok !== okAntes) recado.redesenhar(okAntes = ok);

    const teste = faixa(u, 2.1, 2.7);
    const pulo = Math.sin(Math.PI * faixa(relogio - festa, 0, .6));
    copa.rotation.z = Math.sin(relogio * 1.6) * (.015 + .037 * teste);
    for (const { g, rz } of folhas) g.rotation.z = rz * (1 + .4 * pulo);
    vapores.forEach((v, i) => {
      const fase = (relogio / 2.8 + i * .5) % 1;
      v.position.y = fase * .16;
      v.material.opacity = (.25 + .3 * Math.sin(Math.PI * fase)) * (1 + .5 * teste) + .2 * pulo;
    });
  }

  // ---------- rolagem ----------
  function uDaRolagem() {
    const topo = header.offsetHeight;
    if (!celular.matches) {
      const r = secao.getBoundingClientRect();
      return U_FIM * clamp((topo - r.top) / (r.height - palco.offsetHeight));
    }
    // celular: o card que está no meio da área livre define a etapa
    const linha = (topo + cena.offsetHeight + innerHeight) / 2;
    const y = cards.map(li => { const r = li.getBoundingClientRect(); return r.top + r.height / 2 - linha; });
    y.unshift(secao.getBoundingClientRect().top - topo); // chegada: u = 0 até a seção encostar no topo
    if (y[0] > 0) return 0;
    const k = y.findLastIndex(v => v <= 0);
    const passo = k < 3 ? y[k + 1] - y[k] : y[3] - y[2];
    return Math.min(U_FIM, k - y[k] / passo);
  }

  let uAlvo = estaticoAtual ? U_FIM : 0, u = uAlvo, mx = 0, my = 0, px = 0, py = 0, sujo = true, ultimaAcao = performance.now(), antes = ultimaAcao;
  let visivel = false, rodando = false, perdido = false, uMarcado = NaN, celAtual = celular.matches;

  function limparPasso() {
    uMarcado = NaN;
    cards.forEach(li => { li.classList.remove(ATIVO); li.removeAttribute('aria-current'); });
  }
  function marcarPasso() {
    if (u === uMarcado) return;
    uMarcado = u;
    const n = Math.min(3, Math.floor(u + .6));
    if (n) cards[n - 1].style.setProperty('--p', faixa(u, n - .6, n === 3 ? U_FIM : n + .4));
    cards.forEach((li, i) => {
      li.classList.toggle(ATIVO, i === n - 1);
      if (i === n - 1) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
  }
  function desenhar() {
    aplicar(u);
    posicionarCamera(u, mx, my);
    renderer.render(scene, camera);
    sujo = false;
  }
  function parar() {
    rodando = false;
    renderer.setAnimationLoop(null);
  }
  // o laço só roda com a seção visível e algo a fazer; rolagem, mouse e redimensionamento o religam
  function acordar() {
    if (rodando || !visivel || estaticoAtual || perdido) return;
    rodando = true;
    antes = performance.now();
    renderer.setAnimationLoop(quadro);
  }
  function quadro(agora) {
    const dt = Math.min(.05, (agora - antes) / 1000);
    antes = agora;
    const k = 1 - Math.exp(-dt * 5);
    const movendo = Math.abs(uAlvo - u) > .001 || Math.abs(px - mx) + Math.abs(py - my) > .001;
    // vapor e planta param 5 s depois da última rolagem
    const vivo = agora - ultimaAcao < 5000;
    // o three agenda o próximo quadro depois deste callback; parar já aqui seria desfeito, então adia para depois dele
    if (!movendo && !vivo && !sujo) return queueMicrotask(parar);
    u = movendo ? u + (uAlvo - u) * k : uAlvo;
    mx += (px - mx) * k;
    my += (py - my) * k;
    if (vivo) relogio += dt;
    desenhar();
    marcarPasso();
  }

  // o que depende da janela: sombras e resolução das telas (celular) e modo estático (altura baixa ou movimento reduzido)
  function sincronizar() {
    if (celular.matches !== celAtual) {
      celAtual = celular.matches;
      renderer.shadowMap.enabled = !celAtual;
      scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
      for (const [t, cheia] of escalasTela) t.escalar(esc(cheia));
    }
    if (estatico() === estaticoAtual) return;
    estaticoAtual = !estaticoAtual;
    secao.classList.toggle(ROLAGEM, !estaticoAtual);
    if (estaticoAtual) {
      parar();
      u = uAlvo = U_FIM;
      mx = my = px = py = 0;
      limparPasso();
    } else {
      u = uAlvo = uDaRolagem();
      marcarPasso();
    }
  }
  function redimensionar() {
    sincronizar();
    const w = cena.clientWidth, h = cena.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (!celular.matches && !estaticoAtual) camera.setViewOffset(w, h, -w * .2, 0, w, h);
    else camera.clearViewOffset();
    if (!estaticoAtual) uAlvo = uDaRolagem();
    desenhar(); // setSize limpa o canvas: redesenha já, sem esperar o laço
    acordar();
  }

  const ro = new ResizeObserver(redimensionar);
  const io = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    antes = ultimaAcao = performance.now();
    sujo = true;
    if (visivel) acordar(); else parar();
  });
  const ouvintes = new AbortController();
  const { signal } = ouvintes;

  ro.observe(cena);
  redimensionar();
  if (!estaticoAtual) u = uAlvo;
  desenhar();
  secao.classList.add(VIVO);

  // contexto perdido: desliga tudo e fica a imagem estática, que já está no HTML
  canvas.addEventListener('webglcontextlost', () => {
    perdido = true;
    parar();
    ro.disconnect();
    io.disconnect();
    ouvintes.abort();
    limparPasso();
    renderer.dispose();
    desligar();
  });

  window.__mesa = { renderer, scene, camera, get u() { return u; }, get alvo() { return uAlvo; }, get rodando() { return rodando; } };

  if (!estaticoAtual) marcarPasso();
  addEventListener('scroll', () => {
    if (estaticoAtual) return;
    uAlvo = uDaRolagem();
    ultimaAcao = performance.now();
    acordar();
  }, { passive: true, signal });
  if (fino) {
    addEventListener('pointermove', e => {
      if (estaticoAtual) return;
      px = e.clientX / innerWidth * 2 - 1;
      py = e.clientY / innerHeight * 2 - 1;
      acordar();
    }, { passive: true, signal });
  }
  for (const mq of [celular, baixa, reduzido]) mq.addEventListener('change', redimensionar, { signal });
  io.observe(secao);
}

// ---------- carregamento ----------
// altura do cabeçalho medida, para o palco fixo começar logo abaixo dele (muda em 640px)
const medirCabecalho = () => secao.style.setProperty('--processo-h', header.offsetHeight + 'px');
medirCabecalho();
new ResizeObserver(medirCabecalho).observe(header);

// O scroll suave do site levaria segundos para atravessar os 380vh da seção: saltos que passam por ela são instantâneos.
// A navegação nativa (histórico, foco) faz o salto; só desligamos o scroll suave até o próximo quadro.
// o navegador aplica o salto da âncora depois do layout do quadro seguinte: um rAF só devolveria o scroll suave cedo demais
const doisQuadros = fn => requestAnimationFrame(() => requestAnimationFrame(fn));
const saltoInstantaneo = () => {
  document.documentElement.style.scrollBehavior = 'auto';
  doisQuadros(() => { document.documentElement.style.scrollBehavior = ''; });
};
// o clique numa âncora também dispara popstate; só o Voltar/Avançar (sem clique) entra por ali
let porClique = false;
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  const alvo = a && a.hash.length > 1 && document.getElementById(decodeURIComponent(a.hash.slice(1)));
  if (!alvo || alvo === secao || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  porClique = true;
  doisQuadros(() => { porClique = false; });
  const s = secao.getBoundingClientRect(), y = alvo.getBoundingClientRect().top;
  if (s.bottom <= Math.min(0, y) || s.top >= Math.max(0, y)) return;
  saltoInstantaneo();
});
addEventListener('popstate', () => { if (!porClique) saltoInstantaneo(); });

// Sem WebGL2 fica a imagem. Com ele, a classe de rolagem entra já (o navegador restaura a rolagem de um reload
// com a seção na altura final) e a three.js só é baixada quando a seção chega perto da tela.
if (document.createElement('canvas').getContext('webgl2')) {
  if (!estatico()) secao.classList.add(ROLAGEM);
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    iniciar().catch(err => { desligar(); console.warn('Mesa 3D indisponível, ficou a imagem estática.', err); });
  }, { rootMargin: '1200px 0px' }).observe(secao);
}
