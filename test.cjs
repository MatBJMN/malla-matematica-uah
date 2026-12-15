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
    for(const file of files)assert.ok(fs.existsSync(base+file));
    assert.equal(require(require('node:path').resolve(base+'manifest.json')).start_url,'./');
});
