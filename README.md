# Mi Malla

[Abre la aplicación](https://matbjmn.github.io/malla-matematica-uah/) para crear tu plan de estudios. En iPhone puedes abrir el enlace en Safari y elegir **Compartir → Agregar a Inicio**.

## Carga varios ramos a la vez

1. Elige **Crear mi malla** y escribe el nombre de tu carrera.
2. Pega las filas de Excel o Google Sheets. También puedes descargar la plantilla, editarla y abrir el archivo CSV en UTF-8.
3. Revisa la vista previa y guarda. Cada código debe ser único. Si un ramo tiene varios requisitos, separa sus códigos con una barra vertical. Los requisitos deben pertenecer a semestres anteriores.

| Semestre | Código | Ramo | Créditos | Prerrequisitos |
| --- | --- | --- | --- | --- |
| 1 | MAT101 | Álgebra | 5 | |
| 1 | MAT102 | Geometría | 4 | |
| 2 | MAT201 | Cálculo | 6 | MAT101\|MAT102 |

Puedes usar **Por ramo** para añadir asignaturas individuales. Pulsa **Colores** para elegir tu tema.

## Comparte o transfiere tu malla

En **Compartir**, descarga la malla sin avance para tu curso o el respaldo con avance para usarlo en otro dispositivo. En el dispositivo de destino selecciona **Importar archivo** o **Cambiar de malla → Abrir archivo**. Revisa la vista previa antes de guardar. Cada navegador guarda su propia copia local. Los cambios no se sincronizan automáticamente.

## Pruebas

Desde la raíz de este repositorio ejecuta `node --test test.cjs` con Node.js 24.
