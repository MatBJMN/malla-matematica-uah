/* Los documentos nunca salen del dispositivo. Solo se descarga el modelo de idioma. */
const MallaOCR=(()=>{
const asset=name=>new URL(name,document.baseURI).href;
function words(tsv,width){
    const ratio=800/width;
    return tsv.split('\n').flatMap(row=>{
        const parts=row.split('\t');
        if(parts[0]!=='5')return [];
        const [left,top,w,h]=parts.slice(6,10).map(Number);
        const t=parts.slice(11).join(' ').trim();
        if(!t||!h||!w||!/[\p{L}\p{N}]/u.test(t))return [];
        return [{t,x:left*ratio,y:(top+h)*ratio,w:w*ratio,h:h*ratio}];
    });
}
function cells(items){
    const lines=[];
    for(const it of [...items].sort((a,b)=>a.y-b.y)){
        let line=lines.at(-1);
        if(!line||it.y-line[0].y>Math.max(2.3,it.h*.48))lines.push([it]);
        else line.push(it);
    }
    return lines.flatMap(line=>{
        const row=[];
        const baseline=line.reduce((a,b)=>a+b.y,0)/line.length;
        for(const it of line.sort((a,b)=>a.x-b.x)){
            const prev=row.at(-1);
            if(prev&&it.x-prev.x-prev.w<Math.max(it.h,prev.h)*.88){
                prev.t+=' '+it.t;prev.w=it.x+it.w-prev.x;
            }else row.push({...it,y:baseline});
        }
        return row;
    });
}
function fit(w,h){
    const scale=Math.min(2850/Math.max(w,h),Math.sqrt(5200000/(w*h)));
    return {width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),scale};
}
async function raster(page,canvas){
    if(page instanceof Blob){
        const image=new Image(),url=URL.createObjectURL(page);
        try{
            image.src=url;await image.decode();
            const size=fit(image.naturalWidth,image.naturalHeight);
            canvas.width=size.width;canvas.height=size.height;
            const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(image,0,0,canvas.width,canvas.height);
        }finally{URL.revokeObjectURL(url)}
    }else{
        const v=page.getViewport({scale:1});
        const size=fit(v.width,v.height);
        canvas.width=size.width;canvas.height=size.height;
        await page.render({canvasContext:canvas.getContext('2d'),viewport:page.getViewport({scale:size.scale}),background:'#fff'}).promise;
    }
}
async function scan(source,numbers,progress,signal){
    const stop=()=>{if(signal?.aborted)throw new DOMException('Cancelado','AbortError')};
    stop();
    progress('Preparando el reconocimiento de texto en español…');
    const engine=(await import('./ocr-engine.js')).default;
    const pages=[];
    let worker,label='',timer,fail;
    const failure=new Promise((_,reject)=>{fail=reject});
    const abort=()=>fail(new DOMException('Cancelado','AbortError'));
    signal?.addEventListener('abort',abort,{once:true});
    try{
        stop();
        timer=setTimeout(()=>fail(Error('La descarga del lector tardó demasiado. Reintenta con una conexión estable.')),90000);
        const start=engine.createWorker('spa',1,{
            workerPath:asset('./ocr-worker.js'),workerBlobURL:false,corePath:asset('./ocr-core.js'),
            langPath:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/spa@1.0.0/4.0.0_best_int',
            logger:m=>{
                if(m.status==='recognizing text')progress(label+' · '+Math.round(100*m.progress)+' %');
                if(m.status==='loading language traineddata')progress('Preparando el idioma español…');
            },
            errorHandler:()=>fail(Error('No se pudo preparar el reconocimiento. Comprueba tu conexión y vuelve a intentarlo.'))
        });
        start.then(w=>{if(signal?.aborted)w.terminate()},()=>{});
        worker=await Promise.race([start,failure]);
        clearTimeout(timer);
        await Promise.race([worker.setParameters({tessedit_pageseg_mode:'6',preserve_interword_spaces:'1'}),failure]);
        for(const n of numbers){
            stop();label='Reconociendo página '+n+' de '+(source.numPages||1);
            progress(label);
            const p=source instanceof Blob?source:await source.getPage(n);
            const canvas=document.createElement('canvas');
            try{
                await raster(p,canvas);stop();
                const {data}=await Promise.race([worker.recognize(canvas,{},{text:true,tsv:true}),failure]);
                const items=cells(words(data.tsv||'',canvas.width));
                pages.push({w:800,h:canvas.height*800/canvas.width,items,text:data.text||'',n});
            }finally{canvas.width=canvas.height=1;p.cleanup?.()}
        }
        return pages;
    }finally{
        clearTimeout(timer);signal?.removeEventListener('abort',abort);
        if(worker)await worker.terminate();
    }
}
return {scan,fit,cells,words};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=MallaOCR;
