const base=require('node:fs').existsSync('www/script.js')?'www/':'';
const test=require('node:test'),assert=require('node:assert/strict');
const {parseTable,validate,SAMPLE,consistent,tabulate,toRows,decode,escapeHTML}=require(require('node:path').resolve(base+'script.js'));
const courses=validate(parseTable(SAMPLE));
test('Excel y Sheets, cabeceras reordenadas y separadores',()=>{
    assert.deepEqual(validate(parseTable('Ramo\tSigla\tCréditos\tSemestre\tRequisitos\nÁlgebra\tMAT101\t5\t1\t\nGeometría\tMAT102\t4\t1\t\nCálculo\tMAT201\t6\t2\tMAT101,MAT102')),courses);
    assert.deepEqual(validate(parseTable(tabulate(toRows(courses)))),courses);
});
test('CSV con comillas y decimales',()=>{
    assert.equal(validate(parseTable('1,abc,"Matemática, I",3.5,'))[0].name,'Matemática, I');
    assert.equal(validate(parseTable('1;abc;Taller;3,5;'))[0].credits,3.5);
});
test('duplicados, ciclos, requisitos inexistentes y créditos negativos',()=>{
    for(const text of ['1;a;A;3;\n2;A;B;2;','1;a;A;3;b\n2;b;B;2;a','1;a;A;3;x','1;a;A;-2;','1;a;A;;',''])assert.throws(()=>validate(parseTable(text)));
});
test('avance consistente y exportación limpia',()=>{
    assert.deepEqual(consistent(courses,['MAT201','MAT101']),['MAT101']);
    const data={version:2,title:'Test',rows:toRows(courses),done:courses.map(c=>c.id)};
    assert.deepEqual(decode(data).done,data.done);
    assert.deepEqual(decode({...data,done:[]}).done,[]);
    assert.throws(()=>decode({}));
});
test('texto importado no se interpreta como HTML',()=>assert.equal(escapeHTML('<b>&'), '&lt;b&gt;&amp;'));
test('recursos para instalación',()=>{
    const fs=require('node:fs'),vm=require('node:vm');
    const files=vm.runInNewContext(fs.readFileSync(base+'sw.js','utf8')+'\nfiles',{self:{registration:{scope:'test'},addEventListener(){}}});
    for(const file of files)assert.ok(fs.existsSync(base+file.split("?")[0]));
    assert.equal(require(require('node:path').resolve(base+'manifest.json')).start_url,'./');
});

const pdf=require(require('node:path').resolve(base+'import-pdf.js'));
test('PDF genérico con requisitos por código y nombre',()=>{
    const items=[];
    [['Semestre','Código','Asignatura','Créditos','Prerrequisitos'],
        ['1','ABC101','Introducción a la Ingeniería de Software','5',''],
        ['1','MAT102','Álgebra I','4',''],
        ['2','ABC201','Proyecto','6','ABC101; Álgebra I']].forEach((row,i)=>row.forEach((t,j)=>{
            if(t)items.push({t,x:[20,100,180,420,500][j],y:20+i*20,w:t.length*5,h:10});
        }));
    const data=pdf.extract([{w:750,h:500,items}]);
    assert.equal(data.links,2);assert.equal(data.rows[2][4],'ABC101|MAT102');
    assert.equal(validate(data.rows).length,3);
});
test('PDF con filas en dos columnas semestrales',()=>{
    const items=['1º Sem','2º Sem','Álgebra','Cálculo','4','6'].map((t,i)=>({t,x:50+i%2*200,y:20+Math.floor(i/2)*25,w:35,h:10}));
    const data=pdf.extract([{w:400,h:500,items}]);
    assert.equal(data.rows.length,2);assert.equal(data.rows[1][0],2);
    assert.equal(validate(data.rows)[1].credits,6);
});
test('PDF con referencias desconocidas y créditos ausentes',()=>{
    const data=pdf.resolve([{sem:1,name:'Álgebra',credits:'?',req:'Desconocido'}],'Carrera');
    assert.equal(data.issues.length,1);assert.equal(data.links,0);
    const rows=toRows(validate(parseTable(tabulate(data.rows))));
    assert.equal(rows[0][3],'?');
    assert.equal(validate(pdf.duoc().rows).length,36);
    assert.throws(()=>pdf.extract([{w:500,h:500,items:[]}]));
});

const vivo=require(require('node:path').resolve(base+'vivo.js'));
test('Vivo Duoc: plantilla, requisitos y créditos',()=>{
    const r=validate(vivo.template().rows);
    assert.equal(r.length,33);
    assert.equal(r.reduce((a,b)=>a+b.credits,0),324);
    assert.equal(r.filter(c=>c.req.length).length,17);
    assert.equal(r.find(c=>c.id==='PPY4685').req.length,31);
});
test('Vivo: importar estados sin guardar datos de perfil',()=>{
    const a=vivo.parse(['Usuario personal','I° PERIODO','APROBADA','FUNDAMENTOS CLOUD I','Asignatura requisito de:','REPROBADA','NIVELACIÓN MATEMÁTICA','II° PERIODO','INSCRITA','FUNDAMENTOS CLOUD II','INSCRITA POR SEGUNDA VEZ','Código plan de estudio: 1446815','Versión del plan de estudio: 15'].join('\n'));
    assert.deepEqual(a.done,['INY1102']);
    assert.equal(a.marks.INY1103,'INSCRITA');
    assert.equal(a.marks.MAT1111,'REPROBADA');
    assert.ok(!JSON.stringify(a).includes('Usuario personal'));
});
test('Vivo: no aplicar requisitos de otro plan ni inventar créditos',()=>{
    const a=vivo.parse('I° PERIODO\nÁlgebra\n7 créditos\nII° PERIODO\nCálculo\n8 créditos\nRevisar requisito\nCódigo plan de estudio: 1446815\nVersión del plan de estudio: 16');
    assert.equal(a.rows.length,2);assert.equal(a.rows[0][3],7);assert.equal(a.rows[1][4],'');
    assert.throws(()=>vivo.parse('Sin detalle de asignaturas'));
});
