// Screen-printed travel poster, animated in its own texture on the studio shelf.
export function drawStrawHatPrint(ctx, time) {
  const phase = time * 2.6;
  const fill = (path, color) => { ctx.fillStyle = color; ctx.fill(path); };
  const circle = (x, y, r, color) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  };
  const ink = '#152e38', paper = '#fff0ce', red = '#c64432';
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 360, 460);
  ctx.save();
  ctx.beginPath(); ctx.rect(12, 12, 336, 350); ctx.clip();
  ctx.fillStyle = '#86c6bf'; ctx.fillRect(12,12,336,350);
  circle(263, 92, 68, '#e5ad62');
  for (let row = 0; row < 3; row++) {
    ctx.beginPath(); ctx.moveTo(0, 370);
    for (let x = 0; x <= 360; x += 4) {
      ctx.lineTo(x, 266 + row * 32 + 8 * Math.sin(x * .028 + phase * .75 + row));
    }
    ctx.lineTo(360, 370); ctx.closePath();
    ctx.fillStyle = ['#428b8b','#27646e','#164b57'][row]; ctx.fill();
  }
  ctx.strokeStyle = paper; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const x = (i * 61 + time * 13) % 400 - 20, y = 306 + (i % 3) * 19;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x+9, y+3, x+23, y-2); ctx.stroke();
  }
  ctx.translate(47, 70); ctx.rotate(-.10);
  ctx.fillStyle = '#895535'; ctx.fillRect(-5, -12, 8, 312);
  circle(-1, -13, 7, '#cf944d');
  const flap = 12 * Math.sin(phase);
  const flag = new Path2D();
  flag.moveTo(3,0); flag.bezierCurveTo(82,-20,165,33,253,4 + flap);
  flag.lineTo(243,157 + flap); flag.bezierCurveTo(154,188,82,138,3,163); flag.closePath();
  fill(flag, ink);
  ctx.translate(123, 75 + flap * .22);
  ctx.rotate(.035 * Math.sin(phase));
  ctx.strokeStyle = paper; ctx.lineWidth = 8; ctx.lineCap = 'round';
  for (const sign of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(-53, -sign*40+6); ctx.lineTo(53, sign*40+6); ctx.stroke();
    for (const x of [-1,1]) {
      const y = x * sign * 40 + 6;
      circle(x*54-3,y+3,5,paper); circle(x*54+3,y-3,5,paper);
    }
  }
  circle(0, 0, 36, paper);
  ctx.fillStyle = paper; ctx.fillRect(-17,24,34,20);
  circle(-14,4,9,ink); circle(14,4,9,ink);
  fill(new Path2D('M0 14l-4 7h8z'), ink);
  ctx.fillStyle = ink; ctx.fillRect(-9,31,2,12); ctx.fillRect(6,31,2,12);
  const hat = new Path2D('M-36 -12Q-32 -53 -3 -53Q25 -53 34 -13Z');
  fill(hat, '#f4bf56');
  fill(new Path2D('M-35 -22Q0 -15 32 -23L35 -13Q0 -7 -36 -14Z'), red);
  ctx.beginPath(); ctx.ellipse(0,-13,51,6,0,0,Math.PI*2); ctx.fillStyle='#f6c568'; ctx.fill();
  ctx.restore();
  ctx.fillStyle = ink; ctx.font = '900 49px Georgia, serif'; ctx.fillText('ONE PIECE', 16, 416);
  ctx.fillStyle = red; ctx.fillRect(17,431,35,4);
  ctx.fillStyle = ink; ctx.font = 'bold 13px monospace'; ctx.fillText('GRAND LINE  /  EAST BLUE', 62, 438);
}
