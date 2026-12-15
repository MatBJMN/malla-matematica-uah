/* Solo interpreta el texto que el estudiante pega voluntariamente. */
const VivoDuoc=(()=>{
const periods='I II III IV V VI VII VIII IX X XI XII XIII XIV XV XVI'.split(' ');
const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'').replace('INFRASTRUCTURA','INFRAESTRUCTURA');
const states=['APROBADA','INSCRITA','REPROBADA','NO INSCRITA','CONVALIDADA','HOMOLOGADA'];
const passed=s=>['APROBADA','CONVALIDADA','HOMOLOGADA'].includes(s);
function template(){
    const source=typeof MallaPDF==='undefined'?require('./import-pdf.js'):MallaPDF;
    const plan=source.duoc();
    const credits=[10,8,10,12,8,10,8,8,4,10,8,10,10,14,8,10,10,10,8,4,8,10,10,12,8,12,12,10,12,10,4,20,16];
    // Relaciones de la vista «Revisar requisito», plan 1446815 v15.
    const req={
        INY1103:'INY1102',MAT2121:'MAT1111',INY1104:'INY1102|INY1103',INU4100:'INU3100',
        CIY1102:'CIY1101',INY1106:'INY1105',INU5100:'INU3100|INU4100',EAY4730:'FCE1100',
        AUY1104:'AUY1102',ARY1101:'INY1102|INY1103|INY1104',AUY1105:'AUY1103',
        ARY1102:'INY1102|INY1103|INY1104|ARY1101',CIY1103:'CIY1101|CIY1102',
        CIY1104:'CIY1101|CIY1102|CIY1103',EAY4685:'FCE1100|EAY4730',
        TAY1101:'INY1102|INY1103|CIY1101|INY1104|CIY1102|AUY1102|AUY1103|AUY1104|ARY1101|AUY1105|ARY1102|CIY1103|ADY1103|CIY1104|GEY1102|GEY1101'
    };
    const rows=plan.rows.filter(r=>!r[1].startsWith('OPT'));
    req.PPY4685=rows.filter(r=>r[0]<8).map(r=>r[1]).join('|');
    return {title:plan.title,rows:rows.map(([sem,id,name],i)=>[sem,id,name,credits[i],req[id]||''])};
}
function parse(text,onlyTemplate=false){
    const lines=text.split(/[\n\r\t]+/).map(s=>s.replace(/[\uE000-\uF8FF]/g,'').replace(/\s+/g,' ').trim()).filter(Boolean);
    const field=pat=>{const i=lines.findIndex(s=>pat.test(s));return i<0?'':lines[i].replace(pat,'').trim()||lines[i+1]||''};
    const code=field(/^c[oó]digo (?:del? )?plan de estudio\s*:\s*/i);
    const version=field(/^versi[oó]n del plan de estudio\s*:\s*/i);
    const known=onlyTemplate||(code==='1446815'&&version==='15');
    const data=known?template():{rows:[],title:field(/^descripci[oó]n del plan (?:de )?estudio\s*:\s*/i).slice(0,100)||'Mi carrera Duoc UC'};
    let sem=0,status='',matches=0,ignored=0,seq=0;
    const marks={},seen=new Set(),pending=[];
    const targets=new Map(data.rows.map(r=>[r[0]+':'+key(r[2]),r]));
    for(let i=0;i<lines.length;i++){
        const t=lines[i],u=t.toUpperCase();
        if(/^tipo de plan de estudio/i.test(t))break;
        const period=u.match(/^([IVX]+|\d+)\s*[º°ª.]?\s*PER[IÍ]ODO$/);
        if(period){sem=Number(period[1])||periods.indexOf(period[1])+1;status='';continue}
        if(!sem)continue;
        if(states.includes(u)){status=u;continue}
        if(/^(?:ASIGNATURA REQUISITO|REVISAR REQUISITO|INSCRITA POR |[0-9.,]+ CR[EÉ]DITO)/.test(u))continue;
        const credit=lines[i+1]?.match(/^(\d+(?:[.,]\d+)?)\s*cr[eé]ditos?$/i);
        if(!credit&&!status)continue;
        const k=sem+':'+key(t);
        if(seen.has(k)){status='';continue}
        seen.add(k);
        let r=targets.get(k);
        if(!r&&known&&!credit&&status==='NO INSCRITA'){ignored++;status='';continue}
        if(!r){
            const id='DUOC'+String(++seq).padStart(3,'0');
            r=[sem,id,t,credit?Number(credit[1].replace(',','.')):'?',''];
            data.rows.push(r);
        }else matches++;
        if(status)marks[r[1]]=status;
        if(!r[4]&&/^revisar requisito/i.test(lines[i+2]||'')&&credit)pending.push(t);
        status='';
    }
    if(!onlyTemplate&&(!seen.size||(known&&!matches)))throw Error('No encontré ramos por período. Copia la vista completa de Mi progreso académico o Malla académica, incluyendo el código y la versión del plan al final.');
    const notes=known?['Plan 1446815 · versión 15. Incluye 33 ramos obligatorios (324 créditos) y 17 ramos con requisitos. Los 32 créditos optativos se cursan aparte. Solo se añaden los optativos identificables en el progreso.']:['Este plan aún no tiene una plantilla de requisitos. El texto copiado no incluye las relaciones que Vivo muestra al tocar cada ramo. Revísalas antes de guardar.'];
    if(known&&!onlyTemplate&&matches<33)notes.push('Solo se reconocieron '+matches+' de 33 obligatorios. Revisa que el texto esté completo.');
    if(ignored)notes.push('Se omitieron '+ignored+' entradas sin inscripción ni créditos que no coinciden con el plan obligatorio. Verifica tus optativos.');
    if(pending.length)notes.push('Requisitos por completar en '+pending.join(', ')+'.');
    if(data.rows.some(r=>r[3]==='?'))notes.push('«?» indica créditos que Vivo no detalló en esta vista.');
    const done=Object.keys(marks).filter(id=>passed(marks[id]));
    if(!Object.keys(marks).length)notes.push('Sin estados de avance. Para incluirlos, copia Mi progreso académico.');
    return {...data,done,marks,notes};
}
return {parse,template,states};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=VivoDuoc;
