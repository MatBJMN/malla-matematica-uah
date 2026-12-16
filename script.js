'use strict';
const KEY='miMalla.v2';
const HEADER=['Semestre','Código','Ramo','Créditos','Prerrequisitos'];
const SAMPLE='1;MAT101;Álgebra;5;\n1;MAT102;Geometría;4;\n2;MAT201;Cálculo;6;MAT101|MAT102';
const canonical=s=>String(s??'').trim().toUpperCase();
const token=s=>canonical(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z]/g,'');
function parseTable(text){
    const raw=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').replace(/^\s*\n/,'').trimEnd();
    if(!raw)return [];
    const first=raw.split('\n')[0];
    const sep=first.includes('\t')?'\t':first.split(';').length>=4?';':',';
    const rows=[];
    let row=[],cell='',quoted=false;
    for(let i=0;i<=raw.length;i++){
        const c=raw[i]??'\n';
        if(c==='"'&&quoted&&raw[i+1]==='"'){cell+='"';i++}
        else if(c==='"'&&(quoted||!cell.trim()))quoted=!quoted;
        else if(!quoted&&(c===sep||c==='\n')){
            row.push(cell.trim());cell='';
            if(c==='\n'){
                if(row.some(Boolean))rows.push(row);
                row=[];
            }
        }else cell+=c;
    }
    if(quoted)throw Error('Falta cerrar una comilla en la tabla.');
    const header=rows[0]?.map(token)||[];
    const aliases=[['SEMESTRE','SEM','PERIODO'],['CODIGO','COD','SIGLA','ID'],['RAMO','NOMBRE','ASIGNATURA','NOMBREDELRAMO','MATERIA'],['CREDITOS','CREDITO','SCT','CREDITOSSCT'],['PRERREQUISITOS','PREREQUISITOS','REQUISITOS','PRERREQUISITO','PREREQUISITO']];
    const cols=aliases.map(list=>header.findIndex(s=>list.includes(s)));
    const hasHeader=cols.slice(0,4).every(i=>i>=0);
    if(hasHeader)rows.shift();
    return rows.map((row,i)=>{
        if(row.length<4||(!hasHeader&&row.length>5)||(hasHeader&&row.length>header.length))
            throw Error('Fila '+(i+1+(hasHeader?1:0))+': revisa las columnas. Usa | entre requisitos.');
        return hasHeader?cols.map(j=>row[j]||''):row;
    });
}
function validate(rows){
    if(!rows.length)throw Error('Añade al menos un ramo.');
    const lookup=new Map();
    const courses=rows.map(([s,c,n,k,p=''],i)=>{
        const id=canonical(c),name=String(n??'').trim(),sem=Number(s),credits=k==='?'?null:Number(String(k).replace(',','.'));
        const fail=msg=>{throw Error('Ramo '+(i+1)+' · '+msg)};
        if(!Number.isSafeInteger(sem)||sem<1)fail('El semestre debe ser un número entero positivo.');
        if(!id||/[|,;\t\n]/.test(id)||id==='-')fail('Escribe un código sin separadores.');
        if(lookup.has(id))fail('Código duplicado: '+id);
        if(!name)fail('Falta el nombre de '+id+'.');
        if(!String(k??'').trim()||(credits!==null&&!Number.isFinite(credits))||credits<0)fail('Revisa los créditos de '+id+'.');
        const req=[...new Set(String(p).split(/[|,;]/).map(canonical).filter(x=>x&&x!=='-'))];
        const item={sem,id,name,credits,req};
        lookup.set(id,item);
        return item;
    });
    for(const r of courses)for(const code of r.req){
        if(!lookup.has(code))throw Error(r.id+' requiere '+code+', que no está en la malla.');
        if(lookup.get(code).sem>=r.sem)throw Error('El requisito '+code+' debe ir en un semestre anterior a '+r.id+'.');
    }
    return courses.sort((a,b)=>a.sem-b.sem);
}
const toRows=courses=>courses.map(r=>[r.sem,r.id,r.name,r.credits??'?',r.req.join('|')]);
const tabulate=rows=>rows.map(row=>row.map(v=>/["\n\t]/.test(v)?'"'+String(v).replaceAll('"','""')+'"':v).join('\t')).join('\n');
const unlocked=(r,done)=>r.req.every(c=>done.includes(c));
function consistent(courses,ids){
    const done=[];
    for(const r of courses)if(ids.includes(r.id)&&unlocked(r,done))done.push(r.id);
    return done;
}
function validMarks(marks,rows){
    if(!marks||typeof marks!=='object')return {};
    const ids=new Set(rows.map(r=>r[1]));
    return Object.fromEntries(Object.entries(marks).filter(([id,value])=>ids.has(id)&&['INSCRITA','REPROBADA','NO INSCRITA'].includes(value)));
}
function decode(data){
    if(data?.version!==2||!Array.isArray(data.rows)||!Array.isArray(data.done)||typeof data.title!=='string'||!data.title.trim())throw Error('El archivo no es una malla de Mi Malla.');
    const courses=validate(data.rows);
    return {title:data.title.trim(),rows:toRows(courses),done:consistent(courses,data.done),marks:validMarks(data.marks,data.rows)};
}
function escapeHTML(value){
    return String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
}
if(typeof module!=='undefined'&&module.exports)module.exports={validate,parseTable,consistent,decode,toRows,tabulate,SAMPLE,escapeHTML};
if(typeof document!=='undefined')start();
function start(){
    const $=id=>document.getElementById(id),h=escapeHTML;
    let draftMarks={},plan=null,draftDone=[],editing=false,previewRows=[],color='#6745d6',old=null;
    function warn(msg){$('warning').hidden=!msg;$('warning').textContent=msg}
    function persist(next){
        try{localStorage.setItem(KEY,JSON.stringify({...next,version:2}));plan=next;warn('');return true}
        catch{alert('No se pudo guardar. Revisa el espacio y los permisos del navegador.');return false}
    }
    function show(id){
        for(const screen of ['welcome','builder','board'])$(screen).hidden=screen!==id;
        window.scrollTo(0,0);
    }
    function paint(value,save=true){
        if(!/^#[0-9a-f]{6}$/i.test(value))return;
        color=value;
        const rgb=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16));
        const L=rgb.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
        const style=document.documentElement.style;
        style.setProperty('--accent',value);
        style.setProperty('--ink',L>.179?'#080810':'#fff');
        style.setProperty('--soft','rgb('+rgb.map(x=>Math.round(218+x*.145)).join(',')+')');
        style.setProperty('--strong',L>.14?'rgb('+rgb.map(x=>Math.round(x*.45)).join(',')+')':value);
        $('custom').value=value;
        for(const b of $('swatches').children)b.setAttribute('aria-pressed',b.dataset.color===value);
        if(save)try{localStorage.setItem(KEY+'.theme',value)}catch{warn('El color solo durará esta sesión.')}
    }
    for(const [name,hex] of Object.entries({Violeta:'#6745d6',Rosa:'#bd3974',Océano:'#1b62bb',Bosque:'#06765e',Terracota:'#b24723',Grafito:'#343748'})){
        const b=document.createElement('button');
        b.style.background=hex;b.dataset.color=hex;b.title=name;b.setAttribute('aria-label',name);
        b.onclick=()=>paint(hex);$('swatches').append(b);
    }
    $('theme').onclick=()=>$('colors').showModal();
    $('custom').oninput=e=>paint(e.target.value);
    document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
    function mode(bulk){
        $('pasteBox').hidden=!bulk;$('manualBox').hidden=bulk;
        $('bulk').setAttribute('aria-pressed',bulk);$('manual').setAttribute('aria-pressed',!bulk);
    }
    function preview(){
        $('errors').textContent='';$('preview').replaceChildren();previewRows=[];
        try{
            previewRows=parseTable($('rows').value);
            if(!previewRows.length)return;
            const courses=validate(previewRows);
            const count=new Set(courses.map(r=>r.sem)).size;
            $('preview').innerHTML='<b>Vista previa · '+courses.length+' ramos · '+count+' semestre(s)</b><div class="table"><table><thead><tr>'+HEADER.map(v=>'<th>'+v+'</th>').join('')+'<th></th></tr></thead><tbody>'+previewRows.map((row,i)=>'<tr>'+Array.from({length:5},(_,j)=>'<td>'+h(row[j]??'')+'</td>').join('')+'<td><button class="link" data-edit="'+i+'">Editar</button> <button class="link" data-remove="'+i+'">Quitar</button></td></tr>').join('')+'</tbody></table></div>';
        }catch(e){$('errors').textContent=e.message}
    }
    function build(edit=false){
        $('pdfReport').hidden=true;$('pdfReport').replaceChildren();
        draftMarks=edit?{...plan.marks}:{};editing=edit;
        $('buildTitle').textContent=edit?'Edita tu malla':'Crea tu malla';
        $('career').value=edit?plan.title:'';
        $('rows').value=edit?tabulate(plan.rows):'';
        draftDone=edit?[...plan.done]:[];
        $('single').reset();mode(true);preview();show('builder');
    }
    $('create').onclick=()=>build();
    let catalog;
    const normalizeSearch=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    function searchCatalog(){
        const terms=normalizeSearch($('duocSearch').value.trim()).split(/\s+/);
        const year=$('duocYear').value;
        const matches=catalog.filter(p=>{
            const label=normalizeSearch([p.name,p.code,p.school,p.mode].join(' '));
            return (!year||p.year===Number(year))&&terms.every(term=>label.includes(term));
        });
        $('duocCount').textContent=matches.length+' planes encontrados';
        $('duocResults').replaceChildren(...matches.map(p=>{
            const item=document.createElement('article');
            const title=document.createElement('strong');title.textContent=p.name;
            const meta=document.createElement('p');meta.textContent=[p.code,p.year,p.mode].filter(Boolean).join(' · ');
            const source=document.createElement('a');source.href=p.pdf||p.source;source.target='_blank';source.rel='noopener';
            source.textContent=p.pdf?'Ver PDF oficial':'Ver resolución de Duoc UC';
            item.append(title,meta,source);
            if(p.rows){
                const b=document.createElement('button');b.textContent='Cargar '+p.rows.length+' ramos';
                b.onclick=()=>{
                    if(!$('builder').hidden&&$('rows').value.trim()&&!confirm('¿Reemplazar el borrador con esta malla?'))return;
                    $('duocDialog').close();build();
                    $('career').value=p.name+' · '+p.code;
                    const known=p.code==='1446815';
                    presentPDF({rows:p.rows,links:p.rows.reduce((n,r)=>n+(r[4]?r[4].split('|').length:0),0),issues:[],
                        notes:[known?'Plan 1446815. Incluye los 33 ramos obligatorios. Los 32 créditos optativos se agregan por separado.':'Borrador parcial del plan '+p.code+'. Comprueba los ramos con el PDF oficial. Los créditos y prerrequisitos están pendientes. Los códigos RAM son identificadores locales.']});
                };
                item.append(b);
            }else{
                const note=document.createElement('p');note.textContent='Ramos pendientes de incorporar.';item.append(note);
            }
            return item;
        }));
    }
    $('duocWelcome').onclick=$('duocBuilder').onclick=async()=>{
        $('duocDialog').showModal();$('duocSearch').focus();
        try{
            if(!catalog){
                $('duocCount').textContent='Cargando catálogo…';
                const response=await fetch('./catalogo-duoc.json?v=planes1');
                if(!response.ok)throw Error();
                catalog=await response.json();
            }
            searchCatalog();
        }catch{$('duocCount').textContent='No se pudo cargar el catálogo. Cierra y vuelve a intentar con conexión.'}
    };
    $('duocYear').onchange=$('duocSearch').oninput=()=>{if(catalog)searchCatalog()};
    $('duocClose').onclick=()=>$('duocDialog').close();
    $('edit').onclick=()=>build(true);
    $('replace').onclick=()=>build();
    $('back').onclick=()=>show(plan?'board':'welcome');
    $('rows').oninput=preview;
    $('bulk').onclick=()=>mode(true);
    $('manual').onclick=()=>{
        if(!$('manualBox').hidden)return;
        preview();
        if($('errors').textContent)return alert('Corrige la tabla antes de añadir otro ramo.');
        mode(false);
    };
    $('example').onclick=()=>{
        if(!$('rows').value.trim()||confirm('¿Reemplazar el borrador por tres ramos de ejemplo?')){
            $('pdfReport').hidden=true;$('rows').value=SAMPLE;draftDone=[];draftMarks={};preview();
        }
    };
    $('single').onsubmit=e=>{
        e.preventDefault();
        try{
            const next=[...parseTable($('rows').value),['sem','code','course','credits','req'].map(k=>$(k).value.trim())];
            validate(next);$('rows').value=tabulate(next);preview();
            for(const k of ['code','course','req'])$(k).value='';
            $('code').focus();
        }catch(e){$('errors').textContent=e.message}
    };
    $('preview').onclick=e=>{
        const index=e.target.dataset.edit;
        if(index!==undefined){
            const tr=e.target.closest('tr');
            const row=previewRows[+index];
            if(tr.querySelector('input')){
                const next=previewRows.slice();
                next[+index]=[...tr.querySelectorAll('input')].map(el=>el.value);
                try{
                    validate(next);$('rows').value=tabulate(next);preview();
                }catch(error){alert(error.message)}
            }else{
                if($('preview').querySelector('input'))return alert('Aplica primero la fila que estás editando.');
                for(let j=0;j<5;j++){
                    const input=document.createElement('input');input.value=row[j]??'';
                    input.setAttribute('aria-label',HEADER[j]);tr.cells[j].replaceChildren(input);
                }
                e.target.textContent='Aplicar';tr.cells[0].firstChild.focus();
            }
            return;
        }
        const i=e.target.dataset.remove;
        if(i===undefined)return;
        const next=previewRows.filter((_,j)=>j!==+i);
        try{if(next.length)validate(next);$('rows').value=tabulate(next);preview()}
        catch(e){alert(e.message+' Edita los requisitos en la tabla antes de quitarlo.')}
    };
    $('save').onclick=()=>{
        if($('preview').querySelector('input'))return alert('Pulsa Aplicar para guardar la fila que editaste.');
        if(!$('pdfReport').hidden&&!$('pdfReport').querySelector('input')?.checked){
            $('pdfReport').scrollIntoView({block:'center'});return alert('Revisa los datos detectados y confirma la casilla antes de guardar.');
        }
        const title=$('career').value.trim();
        if(!title){$('career').focus();$('errors').textContent='Escribe el nombre de tu carrera.';return}
        if(!$('manualBox').hidden&&($('code').value||$('course').value))return alert('Pulsa Añadir ramo para incluir el ramo pendiente.');
        try{
            const courses=validate(parseTable($('rows').value));
            const done=consistent(courses,draftDone);
            if(plan&&!editing&&!confirm('Se reemplazará la malla actual y su avance. ¿Continuar?'))return;
            if(plan&&editing&&plan.done.some(c=>!done.includes(c))&&!confirm('Estos cambios quitarán parte de tu avance. ¿Continuar?'))return;
            if(persist({title,rows:toRows(courses),done,marks:validMarks(draftMarks,toRows(courses))})){render();show('board')}
        }catch(e){$('errors').textContent=e.message}
    };
    function download(filename,content,type){
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([content],{type}));
        a.download=filename;document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
    $('template').onclick=()=>download('plantilla-malla.csv','\uFEFF'+HEADER.join(';')+'\r\n'+SAMPLE.replaceAll('\n','\r\n'),'text/csv;charset=utf-8');
    function presentPDF(result){
        const report=$('pdfReport');
        report.hidden=false;
        $('rows').value=tabulate(result.rows);preview();
        report.innerHTML='<strong>Lectura del archivo · '+result.rows.length+' ramos · '+result.links+' vínculos de requisito</strong>'+
            result.notes.map(n=>'<p>'+h(n)+'</p>').join('')+
            (result.issues.length?'<details open><summary>Revisa antes de guardar ('+result.issues.length+')</summary><p>Estas referencias quedaron fuera. Corrígelas en la tabla si corresponde.</p>'+result.issues.map(x=>'<p>'+h(x)+'</p>').join('')+'</details>':'')+
            '<p>Puedes corregir cada fila con Editar en la vista previa. Usa los códigos de los ramos para los requisitos.</p>'+
            '<label><input type="checkbox">Revisé los datos y los requisitos pendientes.</label>';
        if(result.raw){
            const details=document.createElement('details');
            details.open=!result.rows.length;
            const summary=document.createElement('summary');summary.textContent='Ver texto reconocido';
            const area=document.createElement('textarea');area.readOnly=true;area.rows=7;area.value=result.raw;
            area.setAttribute('aria-label','Texto reconocido');
            details.append(summary,area);report.append(details);
        }
        if(result.canComplete){
            const b=document.createElement('button');b.textContent='Completar con ficha UAH 2026';
            b.onclick=()=>{
                if($('rows').value!==tabulate(result.rows)&&!confirm('¿Volver a los datos del archivo y añadir los requisitos de la ficha?'))return;
                presentPDF(MallaPDF.supplement(result));
            };
            report.append(b);
        }
        report.scrollIntoView({block:'center'});
    }
    $('open').onclick=$('file').onclick=()=>$('picker').click();
    $('picker').onchange=async e=>{
        const controller=new AbortController();
        const file=e.target.files[0];if(!file)return;
        e.target.value='';
        try{
            if(/\.(pdf|jpg|jpeg|png|webp|heic|heif)$/i.test(file.name)||file.type==='application/pdf'||file.type.startsWith('image/')||(await file.slice(0,8).text()).includes('%PDF-')){
                if(!$('builder').hidden&&$('rows').value.trim()&&!confirm('¿Reemplazar el borrador por los datos del PDF?'))return;
                const status=msg=>$('pdfStatus').textContent=msg;
                $('cancelRead').onclick=()=>{controller.abort();$('reading').close()};
                $('reading').oncancel=()=>controller.abort();
                $('reading').showModal();status('Buscando ramos y requisitos…');
                try{
                    const result=await MallaPDF.read(file,status,controller.signal);
                    if(controller.signal.aborted)return;
                    if($('builder').hidden)build();
                    $('single').reset();draftDone=[];draftMarks={};mode(true);
                    $('career').value=result.title||$('career').value;
                    presentPDF(result);
                }catch(error){
                    if(controller.signal.aborted)return;
                    const msg=error.name==='PasswordException'?'El documento está protegido. Usa una copia sin contraseña.':
                        error instanceof TypeError?'No se pudo iniciar el lector. Abre la página publicada con conexión y vuelve a intentarlo.':error.message;
                    alert('No se pudo leer la malla. '+(msg||'Intenta con una captura del documento.'));
                }finally{if(!controller.signal.aborted)$('reading').close()}
                return;
            }
            const text=(await file.text()).replace(/^\uFEFF/,'');
            const json=/\.json$/i.test(file.name)?decode(JSON.parse(text)):null;
            if(!json&&!/\.(csv|tsv|txt)$/i.test(file.name)&&!file.type.startsWith('text/'))return alert('Tipo de archivo no compatible. Elige PDF, imagen, CSV, TSV, TXT o un respaldo JSON.');
            const rows=json?tabulate(json.rows):text;
            if(!$('builder').hidden&&$('rows').value.trim()&&!confirm('¿Reemplazar la tabla del borrador con este archivo?'))return;
            if($('builder').hidden)build();
            $('single').reset();
            $('pdfReport').hidden=true;
            if(json)$('career').value=json.title;
            draftDone=json?json.done:[];draftMarks=json?.marks||{};
            $('rows').value=rows;mode(true);preview();
        }catch{alert('No se pudo abrir el archivo. Usa un CSV en UTF-8 o un JSON exportado desde Mi Malla.')}
    };
    $('share').onclick=()=>$('export').showModal();
    for(const key of ['clean','backup'])$(key).onclick=()=>{
        const backup=key==='backup';
        download(backup?'mi-avance.json':'malla.json',JSON.stringify({title:plan.title,rows:plan.rows,version:2,done:backup?plan.done:[],marks:backup?plan.marks:{}},null,2),'application/json');
        $('export').close();
    };
    function render(){
        const courses=validate(plan.rows),done=plan.done;
        const lookup=new Map(courses.map(r=>[r.id,r.name]));
        const completed=courses.filter(r=>done.includes(r.id));
        const sum=arr=>Number(arr.reduce((a,r)=>a+r.credits,0).toFixed(3));
        const pending=courses.filter(r=>r.credits===null).length;
        const pct=Math.round(100*done.length/courses.length);
        $('name').textContent=plan.title;
        $('stats').innerHTML='<div class="inline" aria-live="polite"><strong>'+pct+'% aprobado</strong><span>'+done.length+' de '+courses.length+' ramos</span><span>'+sum(completed)+' de '+sum(courses)+' créditos'+(pending?' conocidos · '+pending+' ramos sin créditos informados':'')+'</span></div><div class="track"><div style="width:'+pct+'%"></div></div>';
        const grid=$('grid'),scroll=grid.scrollLeft;
        grid.replaceChildren();
        for(const sem of new Set(courses.map(r=>r.sem))){
            const list=courses.filter(r=>r.sem===sem);
            const col=document.createElement('div');col.className='column';
            col.innerHTML='<h3>Semestre '+sem+'<span>'+list.filter(r=>done.includes(r.id)).length+'/'+list.length+'</span></h3>';
            for(const r of list){
                const b=document.createElement('button'),ok=done.includes(r.id);
                b.className='course'+(ok?' done':'');b.disabled=!unlocked(r,done);
                b.setAttribute('aria-pressed',ok);
                b.innerHTML='<small>'+h(r.id)+' · '+(r.credits===null?'Créditos pendientes':r.credits+' créditos')+'</small><span>'+h(r.name)+'</span><b>'+(ok?'✓ Aprobado':b.disabled?'Bloqueado':'Disponible')+'</b>';
                const status=plan.marks?.[r.id];
                if(!ok&&status)b.innerHTML+='<small class="priorState">'+h(status)+'</small>';
                if(r.req.length){
                    const needs=r.req.filter(id=>!done.includes(id));
                    b.innerHTML+='<small>'+(needs.length?'Falta: ':'Requiere: ')+h((needs.length?needs:r.req).map(id=>lookup.get(id)).join(', '))+'</small>';
                }
                b.onclick=()=>{
                    const child=courses.find(c=>done.includes(c.id)&&c.req.includes(r.id));
                    if(ok&&child)return alert('Desmarca primero '+child.name+', que requiere este ramo.');
                    if(persist({...plan,done:ok?done.filter(c=>c!==r.id):[...done,r.id]})){
                        const pos=[...grid.querySelectorAll('button')].indexOf(b);
                        render();grid.querySelectorAll('button')[pos].focus({preventScroll:true});
                    }
                };
                col.append(b);
            }
            grid.append(col);
        }
        grid.scrollLeft=scroll;
    }
    $('restart').onclick=()=>{
        if(confirm('¿Quitar todos los ramos aprobados y conservar tu malla?')&&persist({...plan,done:[],marks:{}}))render();
    };
    paint(color,false);
    try{
        paint(localStorage.getItem(KEY+'.theme'),false);
        const saved=localStorage.getItem(KEY);
        if(saved)plan=decode(JSON.parse(saved));
        else old=JSON.parse(localStorage.getItem('mallaProgreso')||'null');
    }catch{warn('No se pudieron leer los datos locales. Revisa los permisos antes de guardar.')}
    if(plan){render();show('board')}
    else if(old&&Object.values(old).some(v=>v===true)){
        $('recover').hidden=false;
        $('recover').onclick=()=>{
            // Compatibilidad exclusiva con el guardado anterior.
            const previous=[["numeros_algebra",1,"PED001","De los Números al Álgebra",5,[]],["lab_sistemas_numericos",1,"PED002","Laboratorio de Sistemas Numéricos",4,[]],["intro_geometria_euclidiana",1,"PED003","Introducción a la Geometría Euclidiana",5,[]],["taller_expresion_escrita",1,"PED004","Taller de Expresión Escrita",6,[]],["algebra_fundamentos",2,"PED005","Álgebra y Fundamentos",6,["PED001","PED003"]],["intro_computacion",2,"PED006","Introducción a la Ciencia de la Computación y Ambientes Digitales",4,[]],["geometria_analitica1",2,"PED007","Geometría Analítica I",6,[]],["taller_expresion_oral",2,"PED008","Taller de Expresión Oral",5,[]],["estadistica_descriptiva",2,"PED009","Estadística Descriptiva",5,[]],["inclusion_educativa",2,"PED010","Inclusión Educativa",5,[]],["intro_educacion",2,"PED011","Introducción a la Educación",6,[]],["optativo_teologica_2",2,"PED012","Optativo Formación Teológica",3,[]],["algebra_lineal",3,"PED013","Álgebra Lineal",5,["PED005"]],["geometria_analitica2",3,"PED014","Geometría Analítica II",10,["PED007"]],["analisis1",3,"PED015","Análisis I",6,["PED001","PED003"]],["lab_matematica_discreta",3,"PED016","Laboratorio de Matemática Discreta",4,[]],["optativo_teologica_3",3,"PED017","Optativo Formación Teológica",3,[]],["optativo_general_3",3,"PED018","Optativo Formación General",3,[]],["estructuras_algebraicas",4,"PED019","Estructuras Algebraicas",5,["PED013"]],["geometria_euclidiana",4,"PED020","Geometría Euclidiana",5,[]],["analisis2",4,"PED021","Análisis II",5,["PED015"]],["fundamentos_didactica_matematica",4,"PED022","Fundamentode la Didáctica de la Matemática",4,[]],["psicologia_aprendizaje",4,"PED023","Psicología del Aprendizaje y Ciclo Vital",5,[]],["curriculum_planificacion",4,"PED024","Curriculum y Planificación",4,[]],["taller_practica_temprana1",4,"PED025","Taller de Práctica Temprana I",4,["PED011"]],["optativo_general_4",4,"PED026","Optativo Formación General",3,[]],["estudio_geometrias",5,"PED027","Estudio de las Geometrías",5,["PED020","PED014"]],["probabilidades",5,"PED028","Probabilidades",5,["PED016"]],["cognicion_matematica",5,"PED029","Cognición y Matemática",5,["PED022","PED023"]],["evaluacion_aprendizajes",5,"PED030","Evaluación de los Aprendizajes",5,["PED024"]],["taller_practica_temprana2",5,"PED031","Taller de Práctica Temprana II",4,["PED025"]],["didactica_numeros_algebra",6,"PED032","Didáctica de los Números y del Álgebra",4,["PED022","PED019"]],["analisis3",6,"PED033","Análisis III",6,["PED021"]],["didactica_geometria",6,"PED034","Didáctica de la Geometría",6,["PED027","PED029"]],["estadistica_inferencial",6,"PED035","Estadística Inferencial",6,["PED028"]],["elab_taller_reflexion1",6,"PED036","ELAB y Taller de Reflexión I",6,["PED031","PED030"]],["ingles1",6,"PED037","Inglés I",6,[]],["didactica_funciones_calculo",7,"PED038","Didáctica de las Funciones y del Cálculo",7,["PED032","PED033"]],["programacion_pensamiento_computacional",7,"PED039","Programación y Pensamiento Computacional para la Enseñanza de la Matemática",7,["PED006","PED032"]],["didactica_estadistica_probabilidades",7,"PED040","Didáctica de la Estadística y de las Probabilidades",7,["PED035","PED029"]],["taller_etica_educacion",7,"PED041","Taller de Ética y Educación",5,[]],["elab_taller_reflexion2",7,"PED042","ELAB y Taller de Reflexión II",6,["PED036","PED030"]],["optativo_general_7",7,"PED043","Optativo Formación Complementaria",6,[]],["investigacion_didactica_matematica",8,"PED044","Investigación en Didáctica de la Matemática",8,["PED038","PED034","PED040"]],["realidad_educacional_chilena",8,"PED045","Realidad Educacional Chilena",8,[]],["elab_taller_reflexion3",8,"PED046","ELAB y Taller de Reflexión III",8,["PED042","PED032"]],["ingles2",8,"PED047","Inglés II",6,["PED037"]],["optativo_general_8",8,"PED048","Optativo Formación Complementaria",6,[]],["historia_epistemologia_matematica",9,"PED049","Historia y Epistemología de la Matemática",9,["PED027","PED019","PED033"]],["taller_diseno_didactico1",9,"PED050","Taller de Diseño Didáctico I",9,["PED044"]],["elab_taller_reflexion4",9,"PED051","ELAB y Taller de Reflexión IV",9,["PED046","PED044","PED045"]],["optativo_general_9",9,"PED052","Optativo Formación Complementaria",6,[]],["seminario_titulacion",10,"PED053","Seminario de Titulación",10,["PED050","PED049","PED051"]],["taller_diseno_didactico2",10,"PED054","Taller de Diseño Didáctico II",10,["PED050"]],["elab_practica_profesional",10,"PED055","ELAB y Práctica Profesional",10,["PED051","PED050"]]];
            build();$('career').value='Pedagogía en Matemática';
            $('rows').value=tabulate(previous.map(r=>r.slice(1)));
            draftDone=previous.filter(r=>old[r[0]]===true).map(r=>r[2]);preview();
        };
    }
    if('serviceWorker' in navigator&&location.protocol==='https:'&&!window.Capacitor?.isNativePlatform?.()){
        navigator.serviceWorker.register('./sw.js').catch(()=>warn('No se pudo preparar el acceso sin conexión.'));
    }
}
