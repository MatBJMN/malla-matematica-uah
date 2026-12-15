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

const ocr=require(require('node:path').resolve(base+'ocr.js'));
test('OCR: unir palabras por celda y reconocer créditos y requisitos',()=>{
    const lines=[];
    [['Semestre','Código','Asignatura','Créditos','Prerrequisitos'],['1','MAT101','Álgebra Lineal','5',''],['2','MAT201','Cálculo','6','MAT101']].forEach((row,i)=>row.forEach((text,j)=>{
        let x=[25,155,300,525,635][j];
        for(const word of text.split(' ')){
            lines.push([5,1,1,1,1,1,x,i*50+50,word.length*7,14,95,word].join('\t'));
            x+=word.length*7+5;
        }
    }));
    const items=ocr.cells(ocr.words(lines.join('\n'),800));
    const result=pdf.extract([{items,w:800,h:500}]);
    assert.equal(result.rows[0][2],'Álgebra Lineal');
    assert.equal(result.rows[0][3],'5');
    assert.equal(result.rows[1][4],'MAT101');
});
test('OCR: limitar el tamaño de imagen en móviles',()=>{
    for(const [w,h] of [[9000,9500],[1080,1920],[3100,1800]]){
        const d=ocr.fit(w,h);
        assert.ok(d.width*d.height<5210000&&d.width<=2850&&d.height<=2850);
    }
});
test('Compatibilidad del respaldo sin integración externa',()=>{
    const data={title:'Plan',version:2,rows:toRows(courses),done:['MAT101'],marks:{MAT102:'INSCRITA'}};
    assert.deepEqual(decode(data).marks,data.marks);
    assert.deepEqual(decode(data).done,data.done);
});
