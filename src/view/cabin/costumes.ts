import type { Group } from 'three';
import { box, group, oval, ring, sew, sign, tube } from '../people/pieces';

export function snowman(parent: Group) {
  const g = group(parent, -0.447, 1.008, -1.446);
  const white = 0xdfe8e8;
  oval(g, white, 0, 0.024, 0, 0.276, 0.298, 0.231);
  oval(g, white, 0, 0.254, 0, 0.241, 0.239, 0.207);
  for (const y of [0.144, 0.216, 0.29]) oval(g, 0x32323a, 0, y, 0.205, 0.014, 0.014, 0.016);
  box(g, 0x292930, 0, 0.222, 0.217, 0.041, 0.519, 0.013).rotation.z = -0.69;
  const head = group(g, 0.014, 0.509, 0);
  oval(head, white, 0, 0, 0, 0.169, 0.152, 0.166);
  for (const s of [-1, 1]) oval(head, 0x252327, s * 0.057, 0.025, 0.154, 0.018, 0.018, 0.012);
  tube(head, 0xe68220, 0, -0.009, 0.203, 0.005, 0.025, 0.146).rotation.set(1.6, 0, -0.91);
  for (let i = -3; i <= 3; i++) oval(head, 0x26252c, i * 0.024, -0.077 + 0.0027 * i * i, 0.144, 0.01, 0.011, 0.011);
  oval(head, 0xf2ad19, 0, 0.106, 0, 0.174, 0.109, 0.178);
  oval(head, 0xe99811, 0, 0.088, 0.027, 0.185, 0.013, 0.202);
  for (const s of [-1, 1]) oval(head, 0xffc23a, s * 0.048, 0.171, 0, 0.013, 0.054, 0.138);
  ring(head, 0x9c342c, 0, -0.119, 0, 0.145, 0.03).rotation.x = 1.64;
  // The builder's name is picked out in black tape on the hard hat.
  for (const [x, y, w, h] of [
    [-0.052, 0.124, 0.008, 0.044],
    [-0.037, 0.143, 0.03, 0.007],
    [-0.037, 0.123, 0.03, 0.007],
    [-0.023, 0.133, 0.008, 0.02],
    [-0.01, 0.124, 0.008, 0.044],
    [0.014, 0.124, 0.008, 0.044],
    [0.002, 0.144, 0.025, 0.006],
    [0.002, 0.104, 0.025, 0.006],
    [0.029, 0.124, 0.008, 0.044],
    [0.054, 0.124, 0.008, 0.044],
  ])
    box(head, 0x453021, -x, y, 0.177, w, h, 0.002);
  box(head, 0x453021, 0.03, 0.114, 0.177, 0.007, 0.03, 0.002).rotation.z = -0.64;
  box(head, 0x453021, -0.041, 0.124, 0.177, 0.007, 0.05, 0.002).rotation.z = -0.59;
  sew(g, 0.17);
  return g;
}
export function horse(parent: Group) {
  const g = group(parent, 0, 1.227, -1.475);
  const chestnut = 0xa35b36,
    sock = 0xe2c59a;
  oval(g, 0x8a492d, 0, 0, 0, 0.54, 0.26, 0.222);
  oval(g, chestnut, -0.339, 0.097, 0, 0.211, 0.232, 0.209);
  for (let i = 0; i < 18; i++) {
    const a = i * 0.38;
    oval(
      g,
      i % 3 ? 0x382322 : 0x4e3425,
      -0.479 + 0.04 * Math.cos(a),
      0.044 + 0.018 * i,
      0.072 * Math.sin(a),
      0.049,
      0.069,
      0.051
    ).rotation.z = 0.5;
  }
  box(g, 0x663421, 0, 0.084, 0.214, 0.03, 0.309, 0.031);
  for (let i = 0; i < 13; i++) box(g, 0xc8ad75, 0.003, 0.232 - i * 0.018, 0.232, 0.023, 0.008, 0.006);
  ring(g, 0xceb27c, 0, 0.041, 0.233, 0.023, 0.006);
  const head = group(g, 0.287, 0.235, 0);
  oval(head, chestnut, 0, 0, 0, 0.178, 0.21, 0.164);
  for (const s of [-1, 1]) {
    oval(head, chestnut, s * 0.106, 0.17, -0.02, 0.044, 0.103, 0.047).rotation.z = -s * 0.35;
    oval(head, 0xe09c79, s * 0.107, 0.178, 0.011, 0.026, 0.064, 0.026).rotation.z = -s * 0.35;
    oval(head, 0xf3e5d3, s * 0.089, 0.034, 0.135, 0.047, 0.057, 0.029);
    oval(head, 0x181519, s * 0.078, 0.03, 0.157, 0.023, 0.03, 0.018);
    oval(head, 0xf9f6de, s * 0.076, 0.045, 0.175, 0.006, 0.006, 0.005);
  }
  oval(head, sock, 0, 0.016, 0.159, 0.031, 0.149, 0.022);
  oval(head, sock, 0, -0.083, 0.172, 0.157, 0.091, 0.113);
  for (const s of [-1, 1]) oval(head, 0x5e3b2c, s * 0.063, -0.068, 0.27, 0.021, 0.013, 0.014);
  for (let i = 0; i < 7; i++)
    oval(head, 0x472826, i * 0.021 - 0.065, 0.163, 0.117, 0.029, 0.075, 0.041).rotation.z = -0.57;
  ring(head, 0x782632, 0, -0.113, 0.118, 0.154, 0.014).rotation.x = 1.52;
  sew(g, 0.18);
  const jaw = group(g, 0.287, 0.095, 0.176);
  oval(jaw, 0x553024, 0, 0, 0.02, 0.132, 0.036, 0.082);
  oval(jaw, sock, 0, -0.034, 0.012, 0.133, 0.033, 0.079);
  return { horse: g, jaw };
}
export function coffin(parent: Group) {
  const g = group(parent, -0.389, 1.288, -1.441);
  g.rotation.z = -0.35;
  g.scale.setScalar(0.81);
  for (const [z, c, width] of [
    [0, 0x774025, 0.49],
    [0.062, 0xa36338, 0.525],
    [0.079, 0x9c592c, 0.493],
    [0.09, 0x59351f, 0.471],
    [0.096, 0xba7a46, 0.452],
  ]) {
    box(g, c, 0, 0, z, width, 0.473, 0.036);
    for (const s of [-1, 1]) box(g, c, s * (width / 2 + 0.429), 0, z, 0.885, 0.384, 0.03).rotation.z = -s * 0.079;
  }
  for (let i = 0; i < 50; i++)
    box(g, 0x925b36, 0, 0.203 * Math.sin(i * 2.43), 0.115, 0.34 + 0.085 * Math.cos(i * 13), 0.0015, 0.002);
  box(g, 0xd8ac57, 0, 0.018, 0.124, 0.214, 0.107, 0.013);
  sign(g, 0, 0.013, 0.132, 0.193, 0.09, (c) => {
    c.fillStyle = '#472b14';
    c.font = 'bold 38px serif';
    c.textAlign = 'center';
    c.fillText('GEORGE', 128, 49);
    c.fillText('PETTIFER', 128, 99);
  });
  for (const s of [-1, 1]) {
    box(g, 0xd7a564, s * 0.399, 0, 0.122, 0.142, 0.021, 0.025);
    for (const a of [-1, 1]) oval(g, 0xdbb26b, 0.399 * s + a * 0.076, 0, 0.123, 0.027, 0.032, 0.012);
  }
  for (let i = 0; i < 23; i++)
    oval(g, 0x546a33, -0.167 + 0.012 * i, 0.118 + 0.002 * i, 0.13, 0.006, 0.037, 0.005).rotation.z =
      i % 2 ? 0.56 : -0.74;
  sew(g, 0.1);
  return g;
}
export function bearskin(parent: Group) {
  const g = group(parent, -0.372, 1.284, -1.48);
  g.scale.setScalar(0.839);
  oval(g, 0x171619, 0, 0.027, 0, 0.193, 0.291, 0.177);
  for (let i = 0; i < 48; i++) {
    const a = i * 2.4;
    oval(
      g,
      i % 3 ? 0x201d20 : 0x121114,
      0.164 * Math.sin(a),
      0.151 * Math.sin(i * 0.83) + 0.025,
      0.159 * Math.cos(a),
      0.032,
      0.096,
      0.032
    );
  }
  ring(g, 0xd6ad5a, 0, -0.038, 0.054, 0.177, 0.011).rotation.x = 2.25;
  for (let i = 0; i < 7; i++) oval(g, 0xe1dbca, 0.163, 0.058 + i * 0.017, 0.096, 0.028, 0.046, 0.021);
  box(g, 0x374a42, 0, -0.309, 0, 0.408, 0.326, 0.394);
  box(g, 0x526659, 0, -0.145, 0, 0.451, 0.029, 0.425);
  for (const s of [-1, 1]) oval(g, 0x242525, s * 0.202, -0.433, 0, 0.034, 0.061, 0.062);
  sew(g, 0.32);
  return g;
}
export function dinosaur(parent: Group) {
  const g = group(parent, -0.253, 1.408, -1.462);
  oval(g, 0x497b42, 0, -0.146, 0, 0.157, 0.181, 0.141);
  oval(g, 0xb6bd68, 0, -0.152, 0.063, 0.126, 0.162, 0.108);
  oval(g, 0x52854a, 0, 0.068, 0, 0.154, 0.151, 0.146);
  oval(g, 0x75964c, 0, 0.03, 0.09, 0.153, 0.086, 0.129);
  for (const s of [-1, 1]) {
    oval(g, 0xf9edb8, s * 0.074, 0.115, 0.119, 0.041, 0.048, 0.03);
    oval(g, 0x28242a, s * 0.074, 0.115, 0.148, 0.015, 0.024, 0.012);
    oval(g, 0x293524, s * 0.043, 0.068, 0.196, 0.009, 0.01, 0.012);
    oval(g, 0x497b42, s * 0.16, -0.101, 0.037, 0.042, 0.088, 0.044).rotation.z = 0.29 * s;
  }
  for (let i = -3; i <= 3; i++) tube(g, 0xfdf2c6, i * 0.032, -0.037, 0.153, 0.014, 0.001, 0.034, 5);
  for (let i = 0; i < 6; i++) tube(g, 0xe59442, 0, 0.201 - 0.032 * i, -i * 0.034, 0.003, 0.038, 0.106, 6);
  sew(g, 0.16);
  return g;
}

/** Trev's cut-out, on the seat beside him with its corrugated edges showing. */
export function cardboardCab(parent: Group) {
  const cab = group(parent, -0.447, 1.184, -1.435);
  cab.rotation.y = -0.38;
  const paint = 0x24262c,
    paper = 0xb08753;
  box(cab, paint, 0, -0.092, 0, 0.463, 0.309, 0.582);
  box(cab, paper, 0, 0.065, 0, 0.47, 0.012, 0.587);
  box(cab, paint, 0, 0.157, -0.059, 0.427, 0.197, 0.412);
  box(cab, 0x677980, 0, 0.154, 0.151, 0.384, 0.146, 0.014);
  box(cab, 0x677980, 0, 0.154, -0.271, 0.384, 0.146, 0.014);
  box(cab, paper, 0, 0.259, -0.059, 0.439, 0.009, 0.429);
  box(cab, 0xaeb6b5, 0, -0.071, 0.299, 0.18, 0.166, 0.016);
  for (let i = -3; i <= 3; i++) box(cab, paint, 0.023 * i, -0.071, 0.309, 0.009, 0.153, 0.007);
  for (const s of [-1, 1]) {
    oval(cab, 0xffedbe, s * 0.16, -0.067, 0.292, 0.047, 0.047, 0.012);
    for (const z of [-0.18, 0.18]) {
      oval(cab, 0x111115, s * 0.232, -0.224, z, 0.016, 0.084, 0.084);
      oval(cab, paper, s * 0.247, -0.224, z, 0.004, 0.037, 0.037);
      box(cab, 0x677980, s * 0.214, 0.155, z * 0.53 - 0.059, 0.008, 0.142, 0.163);
    }
  }
  box(cab, 0xffbd40, 0, 0.293, 0.073, 0.172, 0.064, 0.019);
  sign(cab, 0, 0.293, 0.085, 0.171, 0.063, (c) => {
    c.fillStyle = '#211c1b';
    c.font = 'bold 106px sans-serif';
    c.fillText('TAXI', 16, 101, 223);
  });
  sew(cab, 0.1);
}

/** The striped edge of a folded grey blanket crosses Josh's knees. */
export function kilt(parent: Group) {
  const lap = group(parent, 0, 0.997, -1.352);
  lap.rotation.x = 0.14;
  oval(lap, 0x888789, 0, -0.03, 0, 0.261, 0.092, 0.247);
  for (let i = -5; i <= 5; i++) {
    const fold = group(lap, i * 0.042, -0.071, 0.148 - i * i * 0.0018);
    fold.rotation.z = 0.02 * i;
    oval(fold, i % 2 ? 0x77747a : 0x88868c, 0, -0.047, 0, 0.043, 0.154, 0.083);
    for (const y of [-0.124, -0.151]) oval(fold, 0x484751, 0, y, 0.016, 0.038, 0.008, 0.061);
  }
  box(lap, 0xb8b0a1, 0.144, 0.029, 0.105, 0.069, 0.012, 0.022).rotation.y = -0.31;
  sew(lap, 0.24);
}
