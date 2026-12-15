const SVG_NS = 'http://www.w3.org/2000/svg';

export class DepthGauge {
  private readonly root: HTMLElement;
  private readonly needle: SVGGElement;
  private readonly arc: SVGCircleElement;
  private readonly depthText: SVGTextElement;
  private readonly pctText: SVGTextElement;

  private targetProgress = 0;
  private displayProgress = 0;
  private rafId = 0;
  private completed = false;
  private onComplete?: () => void;

  private readonly arcTotalLen = 527.8;

  constructor(onComplete?: () => void) {
    this.onComplete = onComplete;
    this.root = document.getElementById('loading-screen')!;
    this.needle = document.getElementById('gauge-needle') as unknown as SVGGElement;
    this.arc = document.getElementById('gauge-arc') as unknown as SVGCircleElement;
    this.depthText = document.getElementById('gauge-depth-readout') as unknown as SVGTextElement;
    this.pctText = document.getElementById('gauge-percent-readout') as unknown as SVGTextElement;

    this.buildTicks();
    this.tick();
  }

  private buildTicks(): void {
    const group = document.getElementById('gauge-ticks');
    if (!group) return;

    const totalTicks = 40;
    const startDeg = -135;
    const sweepDeg = 270;
    const cx = 140;
    const cy = 140;

    for (let i = 0; i <= totalTicks; i++) {
      const frac = i / totalTicks;
      const deg = startDeg + frac * sweepDeg;
      const rad = ((deg - 90) * Math.PI) / 180;
      const isMajor = i % 5 === 0;
      const rOuter = 104;
      const rInner = isMajor ? 92 : 98;

      const x1 = cx + Math.cos(rad) * rInner;
      const y1 = cy + Math.sin(rad) * rInner;
      const x2 = cx + Math.cos(rad) * rOuter;
      const y2 = cy + Math.sin(rad) * rOuter;

      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', x1.toFixed(2));
      line.setAttribute('y1', y1.toFixed(2));
      line.setAttribute('x2', x2.toFixed(2));
      line.setAttribute('y2', y2.toFixed(2));
      line.setAttribute('stroke', isMajor ? '#cfa873' : 'rgba(164, 184, 206, 0.36)');
      line.setAttribute('stroke-width', isMajor ? '1.6' : '0.9');
      group.appendChild(line);

      if (i % 10 === 0) {
        const rNum = 78;
        const tx = cx + Math.cos(rad) * rNum;
        const ty = cy + Math.sin(rad) * rNum + 3;
        const label = document.createElementNS(SVG_NS, 'text');
        label.setAttribute('x', tx.toFixed(1));
        label.setAttribute('y', ty.toFixed(1));
        label.setAttribute('text-anchor', 'middle');
        label.setAttribute('fill', 'rgba(205, 218, 232, 0.56)');
        label.setAttribute('font-size', '7');
        label.setAttribute('font-family', 'Copperplate, Cinzel, serif');
        label.setAttribute('letter-spacing', '0.06em');
        label.textContent = String(i * 100);
        group.appendChild(label);
      }
    }
  }

  public setProgress(progress: number): void {
    this.targetProgress = Math.max(this.targetProgress, Math.min(1, progress));
  }

  private tick = (): void => {
    // Smooth, snappy mechanical needle damping
    const delta = this.targetProgress - this.displayProgress;
    this.displayProgress += delta * 0.18;
    if (this.targetProgress >= 1 && Math.abs(1 - this.displayProgress) < 0.006) {
      this.displayProgress = 1;
    }

    const angle = -135 + this.displayProgress * 270;
    this.needle.setAttribute('transform', `rotate(${angle.toFixed(2)} 140 140)`);

    // 270 deg out of 360 is 0.75 of circle circumference (arcTotalLen)
    const activeArc = this.arcTotalLen * 0.75 * this.displayProgress;
    this.arc.setAttribute('stroke-dashoffset', (this.arcTotalLen - activeArc).toFixed(2));

    const depthMeters = Math.round(this.displayProgress * 3420);
    this.depthText.textContent = `${String(depthMeters).padStart(4, '0')} M`;
    const pct = Math.round(this.displayProgress * 100);
    this.pctText.textContent = pct >= 100 ? 'AT DEPTH · READY' : `PRESSURIZING ${pct}%`;

    if (!this.completed && this.displayProgress >= 0.999 && this.targetProgress >= 1) {
      this.completed = true;
      setTimeout(() => {
        this.root.classList.add('is-leaving');
        setTimeout(() => {
          this.root.hidden = true;
          this.onComplete?.();
        }, 520);
      }, 120);
      return;
    }

    this.rafId = requestAnimationFrame(this.tick);
  };

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
  }
}
