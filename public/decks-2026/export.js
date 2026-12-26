"use strict";

// Use the original card resolution and four columns, even on a phone.
async function makePoster(picks) {
  const loadImage = async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return image;
  };
  const [logo, pictures] = await Promise.all([
    loadImage("ball.svg"),
    Promise.all(picks.map(id => id ? loadImage(imageURL(id)) : null)),
    document.fonts.load('850 104px "DM Sans"'),
    document.fonts.load('750 48px "DM Sans"')
  ]);
  const paper = document.createElement("canvas");
  const width = paper.width = 2200;
  const height = paper.height = 1600;
  const ctx = paper.getContext("2d");
  const gradient = ctx.createRadialGradient(1100, 360, 0, 1100, 360, 1720);
  gradient.addColorStop(0, "#195da5");
  gradient.addColorStop(0.65, "#0c3673");
  gradient.addColorStop(1, "#081f49");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  for (let row = 0; row < 36; row++) {
    for (let col = 0; col < 36; col++) {
      const alpha = .24 * Math.max(0, 1 - Math.hypot(row,col)/36);
      ctx.fillStyle = "rgba(172,217,255," + alpha + ")";
      for (const [x,y] of [[col*26,row*26],[width-col*26,height-row*26]]) {
        ctx.beginPath();
        ctx.arc(x,y,3.4,0,2*Math.PI);
        ctx.fill();
      }
    }
  }

  ctx.textBaseline = "middle";
  ctx.font = '850 104px "DM Sans", sans-serif';
  ctx.letterSpacing = "-4px";
  const heading = "Decks I played in ";
  const titleStart = (width - ctx.measureText(heading + "2026").width - 180) / 2;
  ctx.drawImage(logo, titleStart, 56, 156, 144);
  ctx.fillStyle = "white";
  ctx.fillText(heading, titleStart + 180, 135);
  ctx.fillStyle = "#ffda56";
  ctx.fillText("2026", titleStart + 180 + ctx.measureText(heading).width, 135);

  ctx.letterSpacing = "-1px";
  ctx.textAlign = "center";
  ctx.font = '750 48px "DM Sans", sans-serif';
  pictures.forEach((img, index) => {
    const x = 90 + index % 4 * 520;
    const y = 310 + Math.floor(index / 4) * 440;
    ctx.fillStyle = "#fff";
    ctx.fillText(months[index], x + 230, y - 52);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, 460, 320, 25);
    if (img) {
      ctx.fillStyle = "#103a76";
      ctx.shadowColor = "#05163788";
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 14;
      ctx.fill();
      ctx.shadowColor = "transparent";
      ctx.clip();
      ctx.drawImage(img, x, y, 460, 320);
    } else {
      ctx.fillStyle = "#65baff18";
      ctx.fill();
      ctx.strokeStyle = "#8dccffb8";
      ctx.lineWidth = 4;
      ctx.setLineDash([15,12]);
      ctx.stroke();
    }
    ctx.restore();
  });
  return new Promise((resolve, reject) => {
    paper.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG unavailable")), "image/png");
  });
}

downloadButton.addEventListener("click", async () => {
  downloadButton.disabled = true;
  downloadButton.setAttribute("aria-busy", "true");
  try {
    const image = await makePoster(selected.slice());
    const link = document.createElement("a");
    link.download = "my-decks-2026.png";
    link.href = URL.createObjectURL(image);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    byId("announcement").textContent = "Calendar image ready";
  } catch {
    warn("Couldn't save the image. Open the hosted site and try again.");
  } finally {
    downloadButton.disabled = false;
    downloadButton.removeAttribute("aria-busy");
  }
});
