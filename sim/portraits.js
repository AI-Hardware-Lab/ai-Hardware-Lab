// Off-line SVG portraits for the component inspector. Each instance owns its paint IDs.
(() => {
  'use strict';
  let serial = 0;

  // Two significant digits, multiplier, ±5% tolerance. No bands for values outside the palette.
  function resistorBands(ohms) {
    const paint = ['#1b1921', '#853d20', '#db392b', '#ff7c18', '#f9d531',
      '#16934d', '#145bad', '#8241bb', '#878886', '#fffceb'];
    if (ohms === 0) return [[120, paint[0]]];
    if (!(ohms > 0 && Number.isFinite(ohms))) return [];
    const [digits, exponent] = ohms.toExponential(1).split('e');
    const multiplier = Number(exponent) - 1;
    if (multiplier < -3 || multiplier > 9) return [];
    const color = paint[multiplier] || ['gold', 'steel', '#f195af'][-1 - multiplier];
    return [[75, paint[digits[0]]], [98, paint[digits[2]]], [119, color], [165, 'gold']];
  }

  globalThis.partPortrait = (part) => {
    const prefix = 'plpt' + (++serial) + '-';
    const defs = [];
    const ref = name => 'url(#' + prefix + name + ')';
    const rect = (x,y,w,h,fill,r=0) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
    const oval = (x,y,rx,ry,fill) =>
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
    const path = (d,fill) => `<path d="${d}" fill="${fill}"/>`;
    const line = (d,color,width=1) =>
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const group = (attrs,content) => `<g ${attrs}>${content}</g>`;
    const repeat = (n,fn) => Array.from({length:n}, (_,i) => fn(i)).join('');
    function gradient(name, colors, direction='y') {
      const stops = colors.split(' ');
      const start = direction === 'r' ? '<radialGradient' :
        '<linearGradient x2="' + (direction === 'x' ? 1 : 0) + '" y2="' + (direction === 'x' ? 0 : 1) + '"';
      defs.push(start + ' id="' + prefix + name + '">' + stops.map((color,i) =>
        `<stop offset="${i / (stops.length-1)}" stop-color="#${color}"/>`
      ).join('') + (direction === 'r' ? '</radialGradient>' : '</linearGradient>'));
      return ref(name);
    }
    function glow(color) {
      return oval(91,42,84,42,gradient('bloom', color+'94 '+color+'40 '+color+'00','r'));
    }
    const steel = gradient('steel','536170 c0cada ffffff a8b5c4 758599 46505d 8999a8');
    const charcoal = gradient('black','232c37 556170 323f4c 24313f 18212d 0d131b 1b212b');
    const gold = gradient('gold','9e5c12 efb349 fff6ad e8bd49 d19723 b46613 835012');
    const shade = gradient('shade','00000080 0000004a 00000000','r');
    const leads = rect(9,39.5,222,5,steel,1);
    const collars = rect(51,38,138,8,steel,3);
    let art;
    switch (part.type) {
      case 'nmos':
      case 'pmos': {
        const face=gradient('mold','465260 2b3543 192330 131b25');
        const metal=gradient('tab','687787 b7c2cb f3fbff a4b4c1 81929e b4bdc9');
        const accent=part.type==='nmos'?'#6ee7c4':'#ffbe74';
        const leads=repeat(3,i=>{
          const y=22+i*20;
          return rect(125,y-3.4,82,6.8,steel,1.2)+rect(131,y-5,28,10,metal,1.2)
            +rect(162,y-3,2,6,'#38455580');
        });
        art=group('transform="rotate(-5 120 42)"',
          leads+rect(37,11,89,64,'#4e5c69',4)+rect(37,8,89,64,metal,4)
          +oval(53,40,10,10,'#ced7e3')+oval(53,39,10,10,'#49586a')
          +oval(53,40.5,8.7,8.7,'#101722')+rect(69,10,71,65,'#080f18',3)
          +rect(68,7,71,64,face,3)+line('M69 68V11Q69 8 72 8H136','#8794a3',1.3)
          +line('M137 10V69H71','#45515d',1.25)
          +oval(79,59,5,5,'#3c4856')+oval(79,58,4.8,4.8,'#18212b')
          +rect(78,19,16,3,accent,1)+rect(97,19,4,3,accent,1)
          +'<text x="78" y="40" fill="#e6ebef" font-family="monospace" font-weight="bold" font-size="14">'+part.type.toUpperCase()+'</text>'
          +'<text x="94" y="57" fill="#97a9bd" font-family="monospace" font-size="9">PL · 01</text>');
        break;
      }
      case 'resistor': {
        const ceramic = gradient('ceramic','9d6945 f7cb8d f9d297 f0c789 edbf83 e5b170 d0955f a3673d 764627');
        const varnish = gradient('varnish','46210344 ffffff00 ffffff58 ffffff07 ffffff00 56291111 5a28094a 401e0b90');
        const bevel = gradient('bevel','471d1669 ffffff00 ffffff00 76350920 ffffff14 ffffff00 3a1e1b72','x');
        const body = 'M58 42 Q58 23 69 23 H79 C85 23 85 27 93 27 H147 C155 27 155 23 161 23 H171 Q182 23 182 42 Q182 61 171 61 H161 C155 61 155 57 147 57 H93 C85 57 85 61 79 61 H69 Q58 61 58 42Z';
        defs.push(`<clipPath id="${prefix}body">${path(body,'white')}</clipPath>`);
        const bands = resistorBands(part.value).map(([x, color]) => {
          const curve = (x - 120) / 18;
          return path(`M${x-4.7} 23 q${curve} 19 0 38 h9.4 q${curve} -19 0 -38Z`,
            color === 'gold' ? gold : color === 'steel' ? steel : color);
        }).join('');
        art = leads + collars + path(body,ceramic) + group('clip-path="'+ref('body')+'"',
          bands + rect(58,23,124,38,bevel) + rect(58,23,124,38,varnish) +
          line('M63 32 Q66 28 70 28 H79 C86 28 86 32 94 32 H147 Q151 32 157 29 Q161 27 171 28','#fff9db5c',2.2) +
          line('M65 56 Q68 60 80 58 M157 57 Q168 61 176 56','#ffcc8577',1.4));
        break;
      }
      case 'diode':
        art = leads + collars + rect(65,23,110,38,charcoal,6) +
          rect(143,23,15,38,steel) +
          line('M70 25 V59 M169 25 V59','#0004',1.5) +
          line('M73 30 H165','#fff3',2);
        break;
      case 'capacitor': {
        const blue = gradient('blue','122855 2261a9 4a9cdb 2972c5 1460b5 124594 112c55 0b1d40 164287');
        art = rect(119,30,102,4,steel,1) + rect(119,51,89,4,steel,1) +
          rect(47,14,108,56,blue,5) + rect(49,45,105,14,'#bfe1f2ba') +
          repeat(3,i => rect(59+i*29,50.3,15,3.4,'#13345f',1)) +
          line('M139 16 Q147 42 139 68','#08153088',4) +
          line('M143 16 Q151 42 143 68','#96c9f28a',1.6) +
          oval(154,42,7,27,blue) + oval(155,42,6,23,charcoal) +
          oval(47,42,10,28,'#173a6a') + oval(47,42,8,25,steel) +
          oval(47,42,6,22,'#e5edf38c') + line('M47 21 V42 L42 54 M47 42 L52 54','#485e70',1.2);
        break;
      }
      case 'inductor': {
        const copper = gradient('copper','9e461e fdac64 ffe2ad e7813d be551c 873515 61200f a03d15');
        art = rect(13,40,214,5,steel,1) + rect(66,22,108,40,charcoal,6) +
          repeat(9,i => {
            const x = 64 + 13*i;
            const coil = `M${x} 21 Q${x-5} 14 ${x+3} 14 C${x+12} 14 ${x+18} 69 ${x+8} 69 Q${x+5} 69 ${x+5} 64`;
            return line(coil,'#561f10',10) + line(coil,copper,8.6) +
              line(`M${x+3} 12 q6 2 8 17`,'#ffe9b799',1.8);
          });
        break;
      }
      case 'led': {
        const lens = gradient('lens','96102a ff5352 f71d22 f80a16 da061c a90118 610119');
        art = (part.lit ? glow('ff372b') : '') +
          rect(118,30,90,5,steel,1) + rect(119,50,76,5,steel,1) +
          path('M138 17 H79 A25 25 0 0 0 79 67 H138Z',lens) +
          path('M138 31 H95 L87 37 H99 L104 35 H138Z M138 54 H85 V41 H97 L105 50 H138Z','#69102188') +
          line('M65 31 Q70 23 82 23 H124','#ffefdfbf',4) +
          line('M62 39 Q62 37 63 36','#ffdfd78c',3.5) +
          rect(128,12,14,60,lens,4) + rect(131,14,2,53,'#fff5',1) +
          (part.lit ? oval(90,41,33,25,gradient('shine','fffbe3 ffac49ce f8311200','r')) : '');
        break;
      }
      case 'lamp': {
        const bulb = gradient('glass',part.lit ? 'ffbf4ea8 ffea9cfd fff6b5ff ffc947b8 ee81116a' :
          '92aec665 d3ecff4a ffeed024 b9d5fa32 6e97b46f');
        const glass = 'M136 25 C112 25 114 10 87 10 A32 32 0 0 0 87 74 C114 74 112 59 136 59Z';
        art = (part.lit ? glow('ffa531') : '') + path(glass,bulb) + line(glass,'#f7ebc0aa',1.3) +
          line('M64 32 Q72 15 93 17','#fff9',4) + line('M64 54 Q70 66 84 68','#fff4',2) +
          line('M139 37 H111 L85 30 M139 47 H111 L85 54','#afb0a8',2) +
          line('M84 30 l-3 2 6 4 -6 4 6 4 -6 4 6 4 -3 2',part.lit ? '#fff' : '#edbd6d',1.8) +
          rect(157,34,27,16,steel,5) + rect(150,28,27,28,charcoal,6) +
          rect(131,23,39,38,gold,5) + repeat(4,i => rect(134+i*9,22,6,40,steel,3));
        break;
      }
      case 'switch': {
        const lever = group('transform="rotate('+(part.closed ? 30 : -30)+' 120 49)"',
          rect(114,6,12,45,gradient('lever','647385 e4ecf5 ffffff 95a9bc 465263','x'),6));
        art = rect(67,41,106,33,charcoal,7) + rect(66,38,108,28,steel,7) +
          rect(68,39,104,23,'#a7b7c7',6) +
          [80,160].map(x => oval(x,50,7,7,'#38424e') + oval(x,50,6,6,steel) +
            line('M'+(x-3)+' 53 l6 -6','#333d48',2)).join('') +
          oval(120,49,24,13,charcoal) + oval(120,47,23,12,steel) +
          oval(120,47,15,8,'#0b151f') + oval(120,45,11,8,steel) + lever +
          oval(part.closed?94:146,51,3,3,part.closed?'#10fb9d':'#3f515c');
        break;
      }
      case 'dc':
        art = rect(48,20,138,44,steel,4) + rect(177,30,18,24,steel,4) +
          rect(51,19,130,46,charcoal,3) + rect(144,19,37,46,gold,2) +
          rect(137,19,5,46,gold) + line('M61 42 H74 M155 42 H169 M162 35 V49','#f5f2dc',2.5);
        break;
      case 'sine':
      case 'square':
      case 'current': {
        const signal = part.type === 'sine' ? 'M62 41 q7 -24 14 0 t14 0 t14 0 t14 0' :
          part.type === 'square' ? 'M62 52 V30 H78 V52 H94 V30 H110 V52 H119' :
          'M67 41 H111 M101 32 L112 41 101 50';
        art = rect(41,11,158,65,charcoal,9) + rect(41,9,158,61,steel,9) +
          rect(43,11,154,57,'#8292a0',7) + rect(45,12,150,54,'#c0cad4',6) +
          rect(52,17,76,45,'#394750',5) + rect(54,19,72,41,'#0e222a',4) +
          line('M60 41 H120 M90 23 V56','#8fdcc343') + line(signal,'#4ef6b8',2) +
          oval(154,35,16,16,charcoal) + oval(154,33,13,13,steel) +
          oval(154,33,11,11,'#435568') + line('M154 26 V23','#fff',2) +
          [176,187].map((x,i) => oval(x,56,5,5,i ? '#202734':'#bf332d') +
            oval(x,56,2,2,'#0f1420')).join('') + rect(177,22,9,4,'#13b682',2);
        break;
      }
      case 'ammeter':
      case 'voltmeter': {
        const meter=part.type==='ammeter'?'M112 46l8-18 8 18m-12-6h8':'M112 29l8 18 8-18';
        const ticks=repeat(17,i=>group('transform="rotate('+(-54+6.75*i)+' 120 65)"',
          line('M120 15v'+(i%4?3:6),i<14?'#364755':'#bd3b35',i%4?1:1.6)));
        art=rect(56,7,128,73,charcoal,9)+rect(58,5,124,70,steel,8)+rect(61,7,118,65,'#25303c',6)+
          rect(66,10,108,45,'#f2ebd9',4)+ticks+line(meter,'#505666',2)+
          line('M120 55l20-34','#cc4436',1.7)+oval(120,55,7,7,charcoal)+
          oval(85,64,6,6,'#ce4635')+oval(155,64,6,6,'#10151c')+
          oval(85,64,3,3,steel)+oval(155,64,3,3,steel);
        break;
      }
      case 'ground':
        art = rect(29,36,101,12,gradient('earth','075b36 39e16b efd54a f7ce39 078847 0b512f'),2) +
          rect(114,31,53,22,gold,5) + oval(169,42,25,25,gold) +
          oval(169,42,14,14,'#1d2932') + oval(169,42,11,11,steel) +
          line('M163 42 H175 M169 36 V48','#3a4551',3) +
          rect(102,29,33,26,steel,4) + rect(111,29,3,26,'#0004');
        break;
      default: { // Soldered wire junction
        const jacket = gradient('jacket','135566 4ac6bc 63f3cb 279880 175a5d 10373f');
        art = rect(35,39,170,6,gold) + rect(117,42,6,32,gold) +
          rect(24,36,75,12,jacket,3) + rect(141,36,75,12,jacket,3) +
          group('transform="rotate(90 120 42)"',rect(138,36,19,12,jacket,3)) +
          oval(120,42,15,14,steel) + line('M111 38 Q115 31 124 32','#fffc',2);
        break;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 84" width="100%" height="100%" aria-hidden="true"><defs>${defs.join('')}</defs>${oval(120,69,100,10,shade)}${art}</svg>`;
  };
})();
