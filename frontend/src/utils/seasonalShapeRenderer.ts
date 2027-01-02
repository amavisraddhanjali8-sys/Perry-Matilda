/**
 * High-precision Canvas 2D vector silhouette renderer for all 100 Global Calendar Motion Designs.
 * Every silhouette draws centered at (0, 0) scaled to radius `r`.
 */

export function drawCalendarShape(
  ctx: CanvasRenderingContext2D,
  shapeKind: string,
  r: number,
  primary: string,
  secondary: string
): void {
  ctx.fillStyle = primary;
  ctx.strokeStyle = primary;
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (shapeKind) {
    case "stupa": {
      // Base tiers + bell dome + spire
      ctx.fillRect(-r * 0.85, r * 0.55, r * 1.7, r * 0.28);
      ctx.fillRect(-r * 0.65, r * 0.3, r * 1.3, r * 0.25);
      ctx.beginPath();
      ctx.arc(0, r * 0.3, r * 0.55, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.16, -r * 0.22);
      ctx.lineTo(0, -r * 0.98);
      ctx.lineTo(r * 0.16, -r * 0.22);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "bodhi_leaf": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.bezierCurveTo(r * 0.9, -r * 0.35, r * 0.85, r * 0.55, 0, r * 0.75);
      ctx.bezierCurveTo(-r * 0.85, r * 0.55, -r * 0.9, -r * 0.35, 0, -r * 0.95);
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.75);
      ctx.lineTo(0, r * 0.98);
      ctx.stroke();
      break;
    }

    case "dharma_wheel": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22);
        ctx.lineTo(Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98);
        ctx.stroke();
      }
      break;
    }

    case "vesak_lantern":
    case "red_lantern": {
      const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.5);
      grad.addColorStop(0, primary);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = primary;
      ctx.beginPath();
      if (shapeKind === "vesak_lantern") {
        // Octagonal star lantern
        for (let i = 0; i < 8; i++) {
          const a = (Math.PI / 4) * i + Math.PI / 8;
          const x = Math.cos(a) * r * 0.72;
          const y = Math.sin(a) * r * 0.72;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      } else {
        ctx.ellipse(0, -r * 0.05, r * 0.68, r * 0.56, 0, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, r * 0.62);
      ctx.lineTo(-r * 0.25, r * 1.12);
      ctx.moveTo(0, r * 0.68);
      ctx.lineTo(0, r * 1.24);
      ctx.moveTo(r * 0.25, r * 0.62);
      ctx.lineTo(r * 0.25, r * 1.12);
      ctx.stroke();
      break;
    }

    case "mountain": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.75);
      ctx.lineTo(-r * 0.15, -r * 0.85);
      ctx.lineTo(r * 0.35, r * 0.1);
      ctx.lineTo(r * 0.6, -r * 0.35);
      ctx.lineTo(r * 0.95, r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(-r * 0.15, -r * 0.85, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "flame_casket":
    case "diya":
    case "lotus_lamp": {
      // Base bowl
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.15);
      ctx.quadraticCurveTo(0, r * 0.95, r * 0.85, r * 0.15);
      ctx.closePath();
      ctx.fill();
      // Flame
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.quadraticCurveTo(r * 0.42, -r * 0.2, 0, r * 0.12);
      ctx.quadraticCurveTo(-r * 0.42, -r * 0.2, 0, -r * 0.95);
      ctx.fill();
      break;
    }

    case "scroll": {
      ctx.fillRect(-r * 0.55, -r * 0.65, r * 1.1, r * 1.3);
      ctx.fillStyle = secondary;
      ctx.fillRect(-r * 0.75, -r * 0.78, r * 1.5, r * 0.22);
      ctx.fillRect(-r * 0.75, r * 0.56, r * 1.5, r * 0.22);
      break;
    }

    case "jasmine":
    case "sakura":
    case "lily":
    case "rose":
    case "mimosa": {
      const petals = shapeKind === "rose" ? 6 : 5;
      for (let i = 0; i < petals; i++) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * i) / petals);
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.ellipse(0, -r * 0.46, r * 0.28, r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "wheat": {
      ctx.strokeStyle = primary;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.92);
      ctx.lineTo(0, -r * 0.85);
      ctx.stroke();
      for (let i = -3; i <= 2; i++) {
        const y = i * r * 0.24;
        ctx.beginPath();
        ctx.ellipse(-r * 0.24, y, r * 0.24, r * 0.12, -0.5, 0, Math.PI * 2);
        ctx.ellipse(r * 0.24, y, r * 0.24, r * 0.12, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "footprint": {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.15, r * 0.42, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(i * r * 0.19, -r * 0.68 + Math.abs(i) * r * 0.06, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "crescent": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, 0.35, Math.PI * 2 - 0.35);
      ctx.arc(r * 0.34, -r * 0.08, r * 0.64, Math.PI * 2 - 0.6, 0.6, true);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "islamic_star":
    case "christmas_star":
    case "starburst": {
      const spikes = shapeKind === "starburst" ? 10 : 8;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const rad = i % 2 === 0 ? r * 0.96 : r * 0.38;
        const a = (Math.PI / spikes) * i;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "cross":
    case "medical_cross": {
      const arm = shapeKind === "medical_cross" ? 0.36 : 0.24;
      ctx.fillRect(-r * arm * 0.5, -r * 0.9, r * arm, r * 1.8);
      ctx.fillRect(-r * 0.72, -r * (shapeKind === "medical_cross" ? arm * 0.5 : 0.42), r * 1.44, r * arm);
      break;
    }

    case "menorah": {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.85);
      ctx.lineTo(0, -r * 0.82);
      ctx.moveTo(-r * 0.45, r * 0.85);
      ctx.lineTo(r * 0.45, r * 0.85);
      ctx.stroke();
      for (const rad of [0.35, 0.62, 0.88]) {
        ctx.beginPath();
        ctx.arc(0, -r * 0.22, r * rad, 0, Math.PI);
        ctx.stroke();
      }
      ctx.fillStyle = secondary;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.arc(i * r * 0.29, -r * 0.78, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "shofar": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.55);
      ctx.quadraticCurveTo(0, r * 0.75, r * 0.78, -r * 0.65);
      ctx.lineTo(r * 0.95, -r * 0.35);
      ctx.quadraticCurveTo(r * 0.1, r * 0.92, -r * 0.85, r * 0.65);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "dove": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.15);
      ctx.quadraticCurveTo(-r * 0.2, -r * 0.95, r * 0.1, -r * 0.15);
      ctx.quadraticCurveTo(r * 0.55, -r * 0.65, r * 0.95, -r * 0.15);
      ctx.quadraticCurveTo(r * 0.3, r * 0.55, -r * 0.9, r * 0.15);
      ctx.fill();
      break;
    }

    case "splatter":
    case "palette": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        ctx.fillStyle = i % 2 === 0 ? secondary : primary;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "trishula": {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.95);
      ctx.lineTo(0, -r * 0.95);
      ctx.moveTo(-r * 0.55, -r * 0.55);
      ctx.quadraticCurveTo(-r * 0.55, r * 0.05, 0, r * 0.05);
      ctx.quadraticCurveTo(r * 0.55, r * 0.05, r * 0.55, -r * 0.55);
      ctx.stroke();
      break;
    }

    case "buddha": {
      ctx.beginPath();
      ctx.arc(0, -r * 0.55, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.22);
      ctx.lineTo(r * 0.78, r * 0.72);
      ctx.lineTo(-r * 0.78, r * 0.72);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "khanda": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(0, r * 0.95);
      ctx.moveTo(-r * 0.78, -r * 0.5);
      ctx.quadraticCurveTo(-r * 0.95, r * 0.55, -r * 0.2, r * 0.78);
      ctx.moveTo(r * 0.78, -r * 0.5);
      ctx.quadraticCurveTo(r * 0.95, r * 0.55, r * 0.2, r * 0.78);
      ctx.stroke();
      break;
    }

    case "water_drop": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.bezierCurveTo(r * 0.78, 0, r * 0.68, r * 0.88, 0, r * 0.88);
      ctx.bezierCurveTo(-r * 0.68, r * 0.88, -r * 0.78, 0, 0, -r * 0.95);
      ctx.fill();
      break;
    }

    case "sun":
    case "smiley": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.64, Math.sin(a) * r * 0.64);
        ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
        ctx.stroke();
      }
      break;
    }

    case "pongal_pot": {
      ctx.beginPath();
      ctx.arc(0, r * 0.2, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.42, r * 0.55, r * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "mooncake":
    case "full_moon": {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();
      if (shapeKind === "mooncake") {
        ctx.strokeStyle = secondary;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.52, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case "zongzi": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.lineTo(r * 0.85, r * 0.72);
      ctx.lineTo(-r * 0.85, r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.1);
      ctx.lineTo(r * 0.45, r * 0.1);
      ctx.stroke();
      break;
    }

    case "skull": {
      ctx.beginPath();
      ctx.arc(0, -r * 0.12, r * 0.64, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-r * 0.36, r * 0.35, r * 0.72, r * 0.42);
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.12, r * 0.15, 0, Math.PI * 2);
      ctx.arc(r * 0.22, -r * 0.12, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "shamrock": {
      for (let i = 0; i < 4; i++) {
        const a = (Math.PI / 2) * i + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r * 0.36, Math.sin(a) * r * 0.36, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(0, r * 0.3);
      ctx.lineTo(0, r * 0.96);
      ctx.stroke();
      break;
    }

    case "pretzel": {
      ctx.lineWidth = Math.max(1.5, r * 0.2);
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.15, r * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.32, -r * 0.15, r * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }

    case "maple_leaf":
    case "oak_leaf":
    case "holly":
    case "laurel": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.lineTo(r * 0.85, -r * 0.15);
      ctx.lineTo(r * 0.45, r * 0.25);
      ctx.lineTo(r * 0.55, r * 0.65);
      ctx.lineTo(0, r * 0.45);
      ctx.lineTo(-r * 0.55, r * 0.65);
      ctx.lineTo(-r * 0.45, r * 0.25);
      ctx.lineTo(-r * 0.85, -r * 0.15);
      ctx.lineTo(-r * 0.35, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "pumpkin": {
      ctx.beginPath();
      ctx.ellipse(-r * 0.28, r * 0.1, r * 0.48, r * 0.62, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.28, r * 0.1, r * 0.48, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.fillRect(-r * 0.1, -r * 0.82, r * 0.2, r * 0.32);
      break;
    }

    case "mask": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, -r * 0.25);
      ctx.quadraticCurveTo(0, -r * 0.65, r * 0.92, -r * 0.25);
      ctx.quadraticCurveTo(r * 0.65, r * 0.55, 0, r * 0.2);
      ctx.quadraticCurveTo(-r * 0.65, r * 0.55, -r * 0.92, -r * 0.25);
      ctx.fill();
      break;
    }

    case "eiffel": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.lineTo(r * 0.65, r * 0.88);
      ctx.lineTo(r * 0.25, r * 0.88);
      ctx.quadraticCurveTo(0, r * 0.32, -r * 0.25, r * 0.88);
      ctx.lineTo(-r * 0.65, r * 0.88);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "fireball":
    case "torch": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.bezierCurveTo(r * 0.82, -r * 0.15, r * 0.68, r * 0.88, 0, r * 0.88);
      ctx.bezierCurveTo(-r * 0.68, r * 0.88, -r * 0.82, -r * 0.15, 0, -r * 0.96);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, r * 0.28, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "butterfly": {
      ctx.beginPath();
      ctx.ellipse(-r * 0.42, -r * 0.22, r * 0.46, r * 0.35, -0.35, 0, Math.PI * 2);
      ctx.ellipse(r * 0.42, -r * 0.22, r * 0.46, r * 0.35, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, r * 0.35, r * 0.32, r * 0.26, 0.3, 0, Math.PI * 2);
      ctx.ellipse(r * 0.32, r * 0.35, r * 0.32, r * 0.26, -0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "thistle":
    case "seedling":
    case "recycle_leaf": {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.9);
      ctx.lineTo(0, -r * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(-r * 0.38, -r * 0.28, r * 0.4, r * 0.22, -0.5, 0, Math.PI * 2);
      ctx.ellipse(r * 0.38, -r * 0.28, r * 0.4, r * 0.22, 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "pinwheel": {
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((Math.PI / 2) * i);
        ctx.fillStyle = i % 2 === 0 ? primary : secondary;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(r * 0.85, -r * 0.28);
        ctx.lineTo(r * 0.42, r * 0.38);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case "heart":
    case "healing_heart": {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.65);
      ctx.bezierCurveTo(-r * 1.1, -r * 0.15, -r * 0.62, -r * 0.95, 0, -r * 0.28);
      ctx.bezierCurveTo(r * 0.62, -r * 0.95, r * 1.1, -r * 0.15, 0, r * 0.65);
      ctx.fill();
      break;
    }

    case "book": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.78, -r * 0.92, -r * 0.45);
      ctx.lineTo(-r * 0.92, r * 0.55);
      ctx.quadraticCurveTo(-r * 0.5, r * 0.25, 0, r * 0.58);
      ctx.quadraticCurveTo(r * 0.5, r * 0.25, r * 0.92, r * 0.55);
      ctx.lineTo(r * 0.92, -r * 0.45);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.78, 0, -r * 0.55);
      ctx.fill();
      break;
    }

    case "ribbon": {
      ctx.lineWidth = Math.max(1.8, r * 0.22);
      ctx.beginPath();
      ctx.moveTo(-r * 0.45, r * 0.85);
      ctx.bezierCurveTo(r * 0.65, -r * 0.95, -r * 0.65, -r * 0.95, r * 0.45, r * 0.85);
      ctx.stroke();
      break;
    }

    case "wave": {
      ctx.lineWidth = Math.max(1.8, r * 0.22);
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.35);
      ctx.bezierCurveTo(-r * 0.45, -r * 0.68, r * 0.15, -r * 0.68, r * 0.35, -r * 0.05);
      ctx.quadraticCurveTo(r * 0.55, r * 0.42, r * 0.9, r * 0.15);
      ctx.stroke();
      break;
    }

    case "music_note": {
      ctx.beginPath();
      ctx.ellipse(-r * 0.22, r * 0.45, r * 0.32, r * 0.22, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.06, r * 0.42);
      ctx.lineTo(r * 0.06, -r * 0.82);
      ctx.lineTo(r * 0.65, -r * 0.52);
      ctx.stroke();
      break;
    }

    case "lightning": {
      ctx.beginPath();
      ctx.moveTo(r * 0.18, -r * 0.95);
      ctx.lineTo(-r * 0.55, r * 0.05);
      ctx.lineTo(0, r * 0.05);
      ctx.lineTo(-r * 0.18, r * 0.95);
      ctx.lineTo(r * 0.55, -r * 0.05);
      ctx.lineTo(0, -r * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "caduceus": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(0, r * 0.92);
      ctx.moveTo(-r * 0.72, -r * 0.58);
      ctx.quadraticCurveTo(0, -r * 0.88, r * 0.72, -r * 0.58);
      ctx.stroke();
      ctx.strokeStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.38, -r * 0.25);
      ctx.bezierCurveTo(r * 0.55, 0, -r * 0.55, r * 0.45, r * 0.35, r * 0.68);
      ctx.stroke();
      break;
    }

    case "gear": {
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const rad = i % 2 === 0 ? r * 0.92 : r * 0.66;
        const a = (Math.PI / 8) * i;
        const x = Math.cos(a) * rad;
        const y = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "paw": {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.28, r * 0.48, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [tx, ty] of [[-0.55, -0.18], [-0.2, -0.52], [0.2, -0.52], [0.55, -0.18]]) {
        ctx.beginPath();
        ctx.arc(tx * r, ty * r, r * 0.18, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "shield": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(r * 0.78, -r * 0.55);
      ctx.quadraticCurveTo(r * 0.72, r * 0.45, 0, r * 0.94);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.45, -r * 0.78, -r * 0.55);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case "elephant":
    case "tiger":
    case "lion":
    case "dog":
    case "gorilla":
    case "rhino": {
      // Bold recognizable quadruped / head emblem silhouette
      ctx.beginPath();
      ctx.ellipse(-r * 0.1, r * 0.05, r * 0.58, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(r * 0.48, -r * 0.2, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Legs
      ctx.fillRect(-r * 0.48, r * 0.3, r * 0.2, r * 0.52);
      ctx.fillRect(r * 0.12, r * 0.3, r * 0.2, r * 0.52);
      if (shapeKind === "elephant") {
        ctx.beginPath();
        ctx.moveTo(r * 0.72, -r * 0.12);
        ctx.quadraticCurveTo(r * 0.92, r * 0.35, r * 0.62, r * 0.52);
        ctx.stroke();
      } else if (shapeKind === "rhino") {
        ctx.beginPath();
        ctx.moveTo(r * 0.68, -r * 0.28);
        ctx.lineTo(r * 0.96, -r * 0.62);
        ctx.stroke();
      }
      break;
    }

    case "whale_tail": {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.85);
      ctx.quadraticCurveTo(0, 0, -r * 0.88, -r * 0.55);
      ctx.quadraticCurveTo(-r * 0.35, -r * 0.75, 0, -r * 0.15);
      ctx.quadraticCurveTo(r * 0.35, -r * 0.75, r * 0.88, -r * 0.55);
      ctx.quadraticCurveTo(0, 0, 0, r * 0.85);
      ctx.fill();
      break;
    }

    case "penguin": {
      ctx.beginPath();
      ctx.ellipse(0, r * 0.15, r * 0.48, r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -r * 0.55, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.2, r * 0.28, r * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "bee": {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.ellipse(-r * 0.25, -r * 0.48, r * 0.35, r * 0.22, -0.4, 0, Math.PI * 2);
      ctx.ellipse(r * 0.25, -r * 0.48, r * 0.35, r * 0.22, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = primary;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.1, r * 0.64, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "cat":
    case "panda": {
      ctx.beginPath();
      ctx.arc(0, r * 0.12, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      if (shapeKind === "cat") {
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.15);
        ctx.lineTo(-r * 0.62, -r * 0.82);
        ctx.lineTo(-r * 0.12, -r * 0.42);
        ctx.moveTo(r * 0.55, -r * 0.15);
        ctx.lineTo(r * 0.62, -r * 0.82);
        ctx.lineTo(r * 0.12, -r * 0.42);
        ctx.fill();
      } else {
        ctx.fillStyle = secondary;
        ctx.beginPath();
        ctx.arc(-r * 0.48, -r * 0.48, r * 0.24, 0, Math.PI * 2);
        ctx.arc(r * 0.48, -r * 0.48, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case "turtle": {
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.52, r * 0.64, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, -r * 0.78, r * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-r * 0.68, -r * 0.22, r * 0.28, r * 0.14, -0.5, 0, Math.PI * 2);
      ctx.ellipse(r * 0.68, -r * 0.22, r * 0.28, r * 0.14, 0.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "pine_tree": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.96);
      ctx.lineTo(r * 0.55, -r * 0.2);
      ctx.lineTo(r * 0.3, -r * 0.2);
      ctx.lineTo(r * 0.78, r * 0.52);
      ctx.lineTo(-r * 0.78, r * 0.52);
      ctx.lineTo(-r * 0.3, -r * 0.2);
      ctx.lineTo(-r * 0.55, -r * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(-r * 0.14, r * 0.52, r * 0.28, r * 0.4);
      break;
    }

    case "birdhouse": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.92);
      ctx.lineTo(r * 0.85, -r * 0.18);
      ctx.lineTo(r * 0.62, -r * 0.18);
      ctx.lineTo(r * 0.62, r * 0.82);
      ctx.lineTo(-r * 0.62, r * 0.82);
      ctx.lineTo(-r * 0.62, -r * 0.18);
      ctx.lineTo(-r * 0.85, -r * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, r * 0.18, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "cloud": {
      ctx.beginPath();
      ctx.arc(-r * 0.35, r * 0.15, r * 0.38, 0, Math.PI * 2);
      ctx.arc(0, -r * 0.12, r * 0.48, 0, Math.PI * 2);
      ctx.arc(r * 0.42, r * 0.15, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "rocket": {
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.98);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.2, r * 0.36, r * 0.58);
      ctx.lineTo(-r * 0.36, r * 0.58);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.2, 0, -r * 0.98);
      ctx.fill();
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, r * 0.58);
      ctx.lineTo(0, r * 0.98);
      ctx.lineTo(r * 0.2, r * 0.58);
      ctx.fill();
      break;
    }

    case "camera": {
      ctx.fillRect(-r * 0.82, -r * 0.42, r * 1.64, r * 1.05);
      ctx.fillRect(-r * 0.32, -r * 0.68, r * 0.64, r * 0.28);
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(0, r * 0.1, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case "atom": {
      ctx.fillStyle = secondary;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate((Math.PI / 3) * i);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.92, r * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case "bicycle": {
      ctx.beginPath();
      ctx.arc(-r * 0.52, r * 0.28, r * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(r * 0.52, r * 0.28, r * 0.36, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, r * 0.28);
      ctx.lineTo(0, -r * 0.28);
      ctx.lineTo(r * 0.52, r * 0.28);
      ctx.moveTo(0, -r * 0.28);
      ctx.lineTo(-r * 0.25, -r * 0.45);
      ctx.stroke();
      break;
    }

    case "chess_knight": {
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, r * 0.88);
      ctx.lineTo(r * 0.58, r * 0.88);
      ctx.lineTo(r * 0.42, r * 0.58);
      ctx.quadraticCurveTo(r * 0.62, -r * 0.35, -r * 0.05, -r * 0.9);
      ctx.lineTo(-r * 0.62, -r * 0.28);
      ctx.lineTo(-r * 0.15, -r * 0.05);
      ctx.lineTo(-r * 0.42, r * 0.58);
      ctx.closePath();
      ctx.fill();
      break;
    }

    default: {
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
}
