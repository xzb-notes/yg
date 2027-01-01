// 只在读者第一次打开摘抄卡时加载，全部处理在此页面内完成。
(() => {
  'use strict';
  const dialog = document.getElementById('quote-card');
  const image = dialog.querySelector('img');
  const download = dialog.querySelector('a');
  const status = dialog.querySelector('.quote-status');
  const menu = dialog.querySelector('select');
  const prev = dialog.querySelector('[data-quote-prev]');
  const next = dialog.querySelector('[data-quote-next]');
  const modes = [...dialog.querySelectorAll('[data-quote-mode]')];
  const paragraphs = [...document.querySelectorAll('.prose p')].map(p => p.textContent.trim()).filter(Boolean);
  const title = document.querySelector('.readerTitle h1').textContent;
  const type = document.querySelector('.readerTitle .storyMeta a')?.textContent || '';
  const face = getComputedStyle(document.querySelector('.prose')).fontFamily;
  const brush = '"YG Ink","Kaiti SC",' + face;
  const offline = JSON.parse(document.getElementById('quote-art')?.textContent || 'null');
  const glyphs = 'Segmenter' in Intl ? new Intl.Segmenter('zh-Hans', {granularity:'grapheme'}) : null;
  const chars = text => glyphs ? Array.from(glyphs.segment(text), unit=>unit.segment) : Array.from(text);
  let cover, logo, parts, selected = 'art';

  async function picture(source, existing) {
    const item = source ? new Image() : existing;
    if (!item || (!source && location.protocol === 'file:')) return null;
    try {
      if (source) item.src = source;
      if (!item.complete) await item.decode();
      return item.naturalWidth > 0 ? item : null;
    } catch { return null; }
  }

  function splitLines(ctx,text,width) {
    const result = [];
    const closing = '，。？：！、；”’）」》…】,.!?:;';
    const opening = '“‘（「《【';
    for (const [index,paragraph] of text.split(/\n+/).entries()) {
      const letters = chars(paragraph);
      if (!letters.length) continue;
      // 从段末推算整段的断行。优先在标点处换行，减少句尾只剩一两个字的情况。
      const n=letters.length;
      const widths=letters.map(ch=>ctx.measureText(ch).width);
      // 一行能容下的短引语尽量完整保留。
      const inQuote=new Set();
      const pairs={'「':'」','“':'”','《':'》','‘':'’'};
      for (let i=0;i<n;i++) {
        if (!Object.hasOwn(pairs,letters[i])) continue;
        const end=letters.indexOf(pairs[letters[i]],i+1);
        if (end<0 || widths.slice(i,end+1).reduce((sum,w)=>sum+w,0)>width) continue;
        for (let j=i+1;j<=end;j++) inQuote.add(j);
      }
      const best=Array(n+1).fill(Infinity);
      const breaks=Array(n);
      best[n]=0;
      for (let i=n-1;i>=0;i--) {
        let used=0;
        for (let j=i+1;j<=n;j++) {
          used+=widths[j-1];
          if (used>width && j>i+1) break;
          const last=letters[j-1];
          const rest=Math.max(0,1-used/width);
          const mid=j!==n;
          const split=mid && (opening.includes(last) || closing.includes(letters[j]));
          let cost=best[j]+1+rest*rest*(mid?7:4);
          if (split) cost+=50;
          if (inQuote.has(j)) cost+=5;
          if (mid && !closing.includes(last)) cost+=1.55;
          if (mid && /[A-Za-z0-9]/.test(last) && /[A-Za-z0-9]/.test(letters[j])) cost+=6;
          if (j-i<4 && n>5) cost+=4;
          if (cost<best[i]) { best[i]=cost;breaks[i]=j; }
        }
      }
      const lines=[];
      for (let i=0;i<n;i=breaks[i]) lines.push(letters.slice(i,breaks[i]).join(''));
      lines.forEach((line,i)=>result.push({line, gap:index>0 && i===0}));
    }
    return result;
  }

  function draw(text, art, badge) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const paper = '#faf7ef', ink = '#332d27', red = '#a43827';
    const size = chars(text).length < 25 ? 62 : chars(text).length < 70 ? 55 : 49;
    const leading = Math.round(size*1.76);
    ctx.font = size+'px '+face;
    const lines = splitLines(ctx, text, 873);
    const gap = Math.floor(leading*.42);
    const block = leading*lines.length + gap*lines.filter(x=>x.gap).length;
    const top = art ? 610 : 120;
    const height = Math.max(art ? 1280 : 820, top + 372 + block);
    if (!lines.length || height > 5200) throw new Error('line-limit');
    canvas.width=1080;
    canvas.height=height;
    ctx.fillStyle=paper;
    ctx.fillRect(0,0,1080,height);
    if (art) {
      const ratio = Math.max(1080/art.naturalWidth,680/art.naturalHeight);
      const w=art.naturalWidth*ratio,h=art.naturalHeight*ratio;
      ctx.save();
      ctx.beginPath();ctx.rect(0,0,1080,680);ctx.clip();
      ctx.drawImage(art, (1080-w)*.5,(680-h)*.45,w,h);
      const fade=ctx.createLinearGradient(0,417,0,680);
      fade.addColorStop(0,'rgba(250,247,239,0)');
      fade.addColorStop(.5,'rgba(250,247,239,.45)');
      fade.addColorStop(1,paper);
      ctx.fillStyle=fade;ctx.fillRect(0,417,1080,263);
      ctx.restore();
    }
    const start=top + (height-top-block-156)/2;
    // 引号、线和小印使用站点的朱色。正文始终落在无图案的纸面上。
    ctx.fillStyle=red;
    ctx.font='bold 135px Georgia,serif';
    ctx.fillText('“',92, start+32);
    ctx.fillRect(183,start-24,65,2);
    ctx.save();
    ctx.translate(248,start-23);ctx.rotate(Math.PI/4);ctx.fillRect(-5,-5,10,10);ctx.restore();
    ctx.fillStyle=ink;
    ctx.font=size+'px '+face;
    let y = start + leading*.94;
    for (const {line,gap:extra} of lines) {
      if (extra) y+=gap;
      ctx.fillText(line,99,y,880);
      y+=leading;
    }
    ctx.fillStyle='#d2c7b6';
    ctx.fillRect(98,height-189,884,2);
    if (badge) {
      ctx.save();
      ctx.beginPath();ctx.roundRect(101,height-127,66,66,12);ctx.clip();
      ctx.drawImage(badge,96,height-132,76,76);
      ctx.restore();
    }
    ctx.fillStyle=ink;
    ctx.font='55px '+brush;
    ctx.fillText('历程',badge?191:96,height-75);
    const lx=badge?330:234;
    ctx.fillStyle='#ad9d86';
    ctx.fillRect(lx,height-111,2,38);
    ctx.fillStyle=red;
    ctx.font='36px '+face;
    ctx.fillText(type,lx+24,height-80,110);
    ctx.textAlign='right';
    ctx.fillStyle='#564d42';
    ctx.font='44px '+brush;
    ctx.fillText('《'+title+'》',987,height-79,497);
    ctx.save();
    ctx.translate(950,start-64);ctx.rotate(.068);
    ctx.fillStyle=red;
    ctx.beginPath();ctx.roundRect(-24,-14,49,52,6);ctx.fill();
    ctx.strokeStyle=paper;ctx.lineWidth=1.6;
    ctx.beginPath();ctx.roundRect(-20.5,-10.5,42,45,4);ctx.stroke();
    ctx.fillStyle=paper;ctx.font='italic 27px Georgia,serif';ctx.textAlign='center';
    ctx.fillText('yG',0,19);
    ctx.restore();
    const value=canvas.toDataURL('image/png');
    if (!value.startsWith('data:image/png')) throw new Error('canvas');
    return value;
  }

  function render() {
    const item = parts[menu.selectedIndex];
    if (!item) return false;
    let url;
    try {
      url=draw(item.text,selected==='art' && cover,logo);
    } catch (err) {
      if (err.message === 'line-limit') {
        notify('请选择行数较少的段落');
        return false;
      }
      // 浏览器限制画布读回时，使用不含外部图片的纯文字版。
      cover=null;logo=null;
      url=draw(item.text,null,null);
    }
    if (!cover) selected='plain';
    modes[0].disabled=!cover;
    modes.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.quoteMode===selected)));
    status.textContent=cover ? '' : '未能读取篇头画，已改用素笺。';
    image.alt=item.text;
    image.src=download.href=url;
    dialog.querySelector('.dlgBody').scrollTop=0;
    return true;
  }
  function step(by) {
    menu.selectedIndex=(menu.selectedIndex+by+parts.length)%parts.length;
    render();
  }
  prev.addEventListener('click',()=>step(-1));
  next.addEventListener('click',()=>step(1));
  menu.addEventListener('change',render);
  modes.forEach(button=>button.addEventListener('click',()=>{
    selected=button.dataset.quoteMode;
    render();
  }));
  dialog.addEventListener('close',()=>{
    if (dialog.open) return;
    image.removeAttribute('src');
    image.alt='';
    download.removeAttribute('href');
    parts=[];
    menu.replaceChildren();
  });
  window.ygQuotePreview = async selection => {
    [cover,logo]=await Promise.all([
      picture(offline?.cover,document.querySelector('.postIllustration')),
      picture(offline?.logo,document.querySelector('.brandIcon')),
      document.fonts.load('55px '+brush,'历程').catch(()=>{})
    ]);
    parts=paragraphs.map((text,i)=>({text,label:'第 '+(i+1)+' 段 / '+paragraphs.length})).filter(item=>chars(item.text).length<=240);
    if (selection) parts.unshift({text:selection,label:'选中的文字'});
    if (!parts.length) return notify('请在正文中选中 240 字以内的内容');
    menu.replaceChildren(...parts.map(({label},i)=>new Option(label,String(i))));
    prev.disabled=next.disabled=parts.length<2;
    if (render()) dialog.showModal();
  };
})();
