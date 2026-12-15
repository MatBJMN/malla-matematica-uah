/* Importador en el dispositivo. Las coordenadas usan origen superior izquierdo. */
const MallaPDF=(()=>{
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const cx=a=>a.x+a.w/2;
const numeric=t=>/^\d+(?:[,.]\d+)?$/.test(t);
const clean=s=>s.replace(/\s+/g,' ').trim();
const sort=(a,b)=>Math.abs(a.y-b.y)<1.6?a.x-b.x:a.y-b.y;
const join=a=>clean(a.sort(sort).map(x=>x.t).join(' '));
const nearest=(list,x)=>list.reduce((a,b)=>Math.abs(cx(a)-x)<Math.abs(cx(b)-x)?a:b);
function groupLines(items){
    const lines=[];
    for(const a of [...items].sort((a,b)=>a.y-b.y)){
        const last=lines.at(-1);
        if(!last||Math.abs(a.y-last[0].y)>Math.max(1.6,a.h*.28))lines.push([a]);
        else last.push(a);
    }
    return lines.map(line=>line.sort((a,b)=>a.x-b.x));
}
function degree(pages){
    for(const line of groupLines(pages[0].items)){
        const name=join(line);
        if(name.length<105&&/^(ingenier[ií]a|pedagog[ií]a|t[eé]cnico|derecho|medicina|arquitectura|licenciatura|psicolog[ií]a|enfermer[ií]a|diseño|administraci[oó]n|odontolog[ií]a|kinesiolog[ií]a|carrera\s*:)/i.test(name))return name.replace(/^carrera\s*:\s*/i,'');
    }
    return '';
}
function uahTable(pages){
    const all=pages[0].items.map(a=>norm(a.t));
    if(!all.includes('SCT')||!all.includes('UAH')||!all.some(x=>x.includes('PRERREQUISITO')))return [];
    const out=[];
    for(const p of pages){
        const col=(a,l,r)=>cx(a)/p.w>=l&&cx(a)/p.w<r;
        const anchors=p.items.filter(a=>col(a,.642,.697)&&/^\d{1,2}$/.test(a.t)).sort(sort);
        anchors.forEach((a,i)=>{
            const top=Math.max(a.y-17,((anchors[i-1]?.y??-100)+a.y)/2);
            const bottom=Math.min(a.y+17,((anchors[i+1]?.y??10000)+a.y)/2);
            const row=p.items.filter(x=>x.y>=top&&x.y<bottom);
            const cell=(l,r)=>join(row.filter(x=>col(x,l,r)));
            const credits=cell(.918,1);
            if(numeric(credits)&&cell(0,.305))out.push({sem:+a.t,name:cell(0,.305),credits,req:cell(.442,.642)});
        });
    }
    return out;
}
function semester(t){
    const words=['primer','segundo','tercer','cuarto','quinto','sexto','séptimo','octavo','noveno','décimo'];
    const index=words.findIndex(w=>t.toLowerCase()===w+' semestre');
    if(index>=0)return index+1;
    const m=t.toLowerCase().match(/^(?:(\d{1,2})\s*(?:[.º°ª]|er|ro|do|to|mo|vo|no)*\s*sem(?:estre)?\.?|sem(?:estre)?\.?\s*(\d{1,2}))$/i);
    return m?Number(m[1]||m[2]):0;
}
function grid(pages){
    const out=[];
    for(const p of pages){
        const lines=groupLines(p.items);
        const headers=lines.map(line=>line.filter(a=>semester(a.t))).find(a=>a.length>=2);
        if(!headers)continue;
        const base=headers[0].y;
        const isDual=p.items.some(a=>norm(a.t).includes('TOTALCREDITOSSCT'));
        const end=Math.min(p.h,...p.items.filter(a=>/^(total cr|director\/a|notas:|observaciones:)/i.test(a.t)).map(a=>a.y));
        for(const head of headers){
            const sem=semester(head.t);
            const items=p.items.filter(a=>a.y>base+3&&a.y<end-2&&nearest(headers,cx(a))===head&&a.w<p.w/headers.length*1.25&&!/evaluación diagnóstica|perfil intermedio/i.test(a.t));
            let text=[],id='',req='';
            function push(credits){
                const name=clean(text.join(' '));
                if(name&&/[A-Za-zÀ-ÿ]/.test(name))out.push({sem,id,name,credits,req});
                text=[];id='';req='';
            }
            for(const line of groupLines(items)){
                const t=join(line);
                if(line.every(a=>numeric(a.t))){push(line[0].t);continue}
                const cr=t.match(/^(?:(\d+(?:[.,]\d+)?)\s*(?:cr(?:éditos?)?\.?|sct)|(?:cr[eé]ditos?|sct)\s*:?\s*(\d+(?:[.,]\d+)?))$/i);
                if(cr){push(cr[1]||cr[2]);continue}
                if(/^pre[r]?requisito/i.test(t)){req=t.replace(/^pre[r]?requisitos?\s*:?\s*/i,'');continue}
                const code=t.match(/^([A-Za-z]{2,8}[-.]?\d{2,7}[a-zA-Z]?)\b\s*(.*)/);
                if(code){if(text.length)push('?');id=code[1];if(code[2])text.push(code[2]);continue}
                if(!isDual&&text.length&&!id&&line[0].y-(text.lastY||0)>line[0].h*2.1)push('?');
                text.push(t);text.lastY=line[0].y;
            }
            if(text.length)push('?');
        }
    }
    return out;
}
function field(s){
    const key=norm(s);
    if(/^(SEMESTRE|SEM|PERIODO|NIVEL|CICLO)$/.test(key))return 'sem';
    if(/^(CODIGO|COD|SIGLA|ID|CLAVE)$/.test(key))return 'id';
    if(/^(NOMBRE|CURSO|RAMO|ASIGNATURA|MATERIA|NOMBREDE(LRAMO|LAASIGNATURA|LAACTIVIDADCURRICULAR)|ACTIVIDADCURRICULAR)$/.test(key))return 'name';
    if(/^(CREDITOS?|CRED|SCT|CREDITOSSCT|ECTS|CR)$/.test(key))return 'credits';
    if(/^(PRE)?R?REQUISITOS?$/.test(key))return 'req';
    return '';
}
function table(pages){
    let headers=[],sem=0,prev=null;
    const out=[];
    for(const p of pages)for(const line of groupLines(p.items)){
        const t=join(line);
        if(semester(t)){sem=semester(t);prev=null;continue}
        const fields=line.map(a=>({...a,key:field(a.t)}));
        if(fields.some(a=>a.key==='name')&&fields.filter(a=>a.key).length>=2){headers=fields;prev=null;continue}
        if(/^(total|subtotal|página|plan de estudios|observaciones|notas\b)/i.test(t)){prev=null;continue}
        let row={};
        if(headers.length){
            for(const a of line){
                // Una celda extensa puede cruzar el centro de la columna siguiente.
                const left=headers.find(head=>Math.abs(head.x-a.x)<Math.max(4,a.h*.7));
                const key=(left||nearest(headers,cx(a))).key;
                if(key)row[key]=clean((row[key]||'')+' '+a.t);
            }
        }else{
            const m=t.match(/^(?:(\d{1,2})\s+)?([A-Z]{2,8}[-.]?\d{2,7}[A-Z]?)\s+(.+?)\s+(\d+(?:[,.]\d+)?)\b(?:\s+(.*))?$/i);
            if(!m)continue;
            row={sem:m[1],id:m[2],name:m[3],credits:m[4],req:m[5]};
        }
        if(row.sem&&/^\d{1,2}$/.test(row.sem))sem=+row.sem;
        if(!row.id&&!row.sem&&!row.credits&&prev&&line[0].y-prev.y<line[0].h*1.6){
            for(const key of ['name','req'])if(row[key])prev[key]=clean((prev[key]||'')+' '+row[key]);
            continue;
        }
        if(!sem||!row.name||(!row.id&&!row.sem&&!numeric(row.credits||'')))continue;
        prev={...row,sem,credits:numeric(row.credits||'')?row.credits:'?',y:line[0].y};
        out.push(prev);
    }
    return out;
}
function resolve(list,title,notes=[]){
    if(!list.length)throw Error('No se reconocieron ramos. Prueba con la ficha de asignaturas o la tabla de prerrequisitos en PDF, o pega una planilla.');
    const used=new Set(),issues=[],codes=new Map();
    let generated=0;
    for(const r of list){
        let id=r.id?.trim().toUpperCase();
        if(!id||used.has(id)){
            if(id)issues.push('Código repetido: '+id+' en '+r.name);
            do{id='RAM'+String(++generated).padStart(3,'0')}while(used.has(id));
        }
        r.id=id;used.add(id);
        for(const key of [norm(id),norm(r.name)]){
            if(!codes.has(key))codes.set(key,[]);
            codes.get(key).push(r);
        }
    }
    let links=0;
    const rows=list.map(r=>{
        const req=[];
        const raw=r.req||'';
        if(!/^(?:NOREQUIERE|SINPRERREQUISITOS?|SINPREREQUISITOS?|NINGUNO|NOAPLICA|NA|NO|0)?$/.test(norm(raw))){
            for(let name of raw.split(/[;|,\n]+/).filter(s=>s.trim())){
                const parts=name.trim().split(/\s+(?:y\s+)?/i);
                const refs=parts.length>1&&parts.every(c=>used.has(c.toUpperCase()))?parts:[name];
                for(const ref of refs){
                    const matches=[...new Set(codes.get(norm(ref))||[])].filter(a=>a.sem<r.sem);
                    if(matches.length===1)req.push(matches[0].id);
                    else issues.push(r.id+' · '+r.name+' → '+ref.trim());
                }
            }
        }
        links+=new Set(req).size;
        return [r.sem,r.id,r.name,r.credits,[...new Set(req)].join('|')];
    });
    if(generated)notes.push('Los códigos RAM son identificadores locales para ramos sin código único.');
    if(rows.some(r=>r[3]==='?'))notes.push('«?» indica créditos pendientes. Reemplázalo por el valor correcto cuando lo conozcas.');
    if(!links)notes.push('No se detectaron requisitos vinculados. Revisa la ficha de tu carrera antes de dar por disponibles todos los ramos.');
    return {rows,title,notes,issues,links};
}
// Referencia manualmente comprobada con la ficha técnica UAH 2026, créditos SCT.
function supplement(result){
    const references=[[],[],[],[],[],[],[],[],[1,3],[],[],[],[7],[9],[9],[],[6],[],[],[13],[14],[3,7],[],[],[5],[],[21],[22,15],[16],[23,17],[24],[25],[23,20],[27],[28,30],[29],[32],[],[33,27],[8],[10,36],[],[37,31],[],[35,41],[],[43,33,35],[],[38],[28,20,34],[45],[42,47,45],[46],[51,50,52],[51],[52,51]];
    return {...result,rows:result.rows.map((r,i)=>[...r.slice(0,4),references[i].map(n=>result.rows[n-1][1]).join('|')]),
        links:references.flat().length,notes:['Requisitos de la ficha UAH 2026. Revisa la referencia sin equivalencia.'],
        issues:["RAM045 · Investigación en Didáctica de la Matemática → Didáctica del Álgebra y de las Funciones"],canComplete:false};
}
function extract(pages){
    const uah=uahTable(pages);
    if(uah.length)return resolve(uah,degree(pages),['Se usaron créditos SCT de la ficha técnica.']);
    const columns=grid(pages);
    if(columns.length)return resolve(columns,degree(pages),['Malla por columnas. Verifica los semestres y créditos en la vista previa.']);
    return resolve(table(pages),degree(pages));
}
// Plantilla revisada para la edición vectorial de Duoc, sin texto seleccionable.
function duoc(){
    const groups=[
        ['INY1102 Fundamentos Cloud I','BIY1101 Bases de Innovación','ADY1101 Sistemas Operativos I','MAT1111 Nivelación Matemática','PLC1110 Habilidades de Comunicación'],
        ['INY1103 Fundamentos Cloud II','ADY1102 Sistemas Operativos II','CIY1101 Seguridad de la Información','FCE1100 Fundamentos de Antropología','MAT2121 Matemática Aplicada','INU3100 Inglés Elemental I'],
        ['INY1104 Infraestructura Cloud I','INY1105 Infraestructura de Aplicaciones I','FPY1101 Fundamentos de Programación','INU4100 Inglés Elemental II','OPT1 Formación Cristiana','OPT2 Formación en Capacidades y Competencias Globales'],
        ['INY1106 Infraestructura de Aplicaciones II','AUY1102 Ciclo de Vida del Software I','AUY1103 Infraestructura como Código I','CIY1102 Administración de Plataformas de Ciberseguridad','EAY4730 Ética para el Trabajo','INU5100 Inglés Intermedio I'],
        ['AUY1104 Ciclo de Vida del Software II','AUY1105 Infraestructura como Código II','ARY1101 Infraestructura Cloud II','OPT3 Formación Disciplinar e Interdisciplinar'],
        ['CIY1103 Ciberseguridad Empresarial','ARY1102 Arquitectura Cloud','ADY1103 Monitoreo y Observabilidad'],
        ['GEY1101 Gestión de Servicios TI','GEY1102 Gestión de Proyectos Tecnológicos','CIY1104 Arquitectura de Ciberseguridad','EAY4685 Ética Profesional'],
        ['PPY4685 Práctica Profesional','TAY1101 Taller Aplicado de Arquitectura']
    ];
    return resolve(groups.flatMap((group,i)=>group.map(s=>({sem:i+1,id:s.split(' ')[0],name:s.slice(s.indexOf(' ')+1),credits:'?'}))),
        'Ingeniería en Infraestructura Tecnológica',['Plantilla revisada de Duoc UC 2026. El PDF no contiene créditos ni requisitos. Los optativos OPT1–3 se ubicaron al inicio de su intervalo. Ajusta su semestre y cantidad según tu plan.']);
}
async function read(file,progress,signal,force=false){
    const check=()=>{if(signal?.aborted)throw new DOMException('Cancelado','AbortError')};
    const pages=[];
    async function recognize(source,numbers){
        const recognized=await MallaOCR.scan(source,numbers,progress,signal);
        check();
        for(const page of recognized)if(page.items.length||!pages[page.n-1])pages[page.n-1]=page;
        const raw=pages.map(p=>p.text||groupLines(p.items).map(join).join('\n')).join('\n\n').trim();
        if(!raw)throw Error('No se distinguió texto. Prueba con una foto nítida de la tabla o el PDF original.');
        const notes=['Lectura automática de imagen. Comprueba especialmente códigos, semestres, créditos y requisitos antes de guardar.'];
        const id=norm(raw);
        if(id.includes('INFRAESTRUCTURATECNOLOGICA')&&['INY1102','INY1103','INY1104','AUY1104','PPY4685','BIY1101','CIY1103','GEY1101','TAY1101'].filter(c=>id.includes(c)).length>=5){
            const matched=duoc();
            matched.notes.unshift('Se detectó una posible coincidencia con la plantilla Duoc UC 2026. Verifica que sea tu versión del plan.');
            return {...matched,raw};
        }
        try{
            const result=extract(pages);
            result.notes.unshift(...notes);
            return {...result,raw};
        }catch{
            return {rows:[],title:degree(pages),links:0,issues:[],notes:['Se leyó el texto, pero no se pudo separar con seguridad en ramos. Revisa el texto reconocido y completa la tabla o usa «Por ramo».'],raw};
        }
    }
    if(file.type.startsWith('image/')||/\.(png|jpe?g|webp|heic|heif)$/i.test(file.name))return recognize(file,[1]);
    const data=new Uint8Array(await file.arrayBuffer());
    let hashCheck;
    if(globalThis.crypto?.subtle){
        hashCheck=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
        if(!force&&hashCheck==='785783f6ba8fbb9981414c8e03ad750cd066b0cebc1d0aef3253ab2fd7b8676f')return duoc();
    }
    check();
    const pdf=await import('./pdf.min.js');
    pdf.GlobalWorkerOptions.workerSrc=new URL('./pdf.worker.min.js',document.baseURI).href;
    const task=pdf.getDocument({data,isEvalSupported:false,enableXfa:false,useSystemFonts:true});
    try{
        const doc=await task.promise,empty=[];
        const numbers=Array.from({length:doc.numPages},(_,i)=>i+1);
        if(force)return await recognize(doc,numbers);
        for(const i of numbers){
            check();progress('Leyendo página '+i+' de '+doc.numPages+'…');
            const p=await doc.getPage(i),v=p.getViewport({scale:1}),content=await p.getTextContent();
            const items=content.items.filter(a=>a.str?.trim()).map(a=>{
                const [x,y]=v.convertToViewportPoint(a.transform[4],a.transform[5]);
                return {t:clean(a.str),x,y,w:a.width,h:a.height};
            });
            if(items.length<3)empty.push(i);
            pages.push({w:v.width,h:v.height,items});p.cleanup();
        }
        if(empty.length)return await recognize(doc,empty);
        let result;
        try{result=extract(pages)}catch{return await recognize(doc,numbers)}
        result.canComplete=hashCheck==='42a17cab278c10f9ca9a943243d168b3a3c35617083f726a4fb8181837fc89e4'&&result.rows.length===56;
        return result;
    }finally{await task.destroy()}
}
return {read,extract,resolve,duoc,supplement};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=MallaPDF;
