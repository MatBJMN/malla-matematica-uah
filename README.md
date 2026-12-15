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

## Importar un PDF

Elige **Importar PDF, foto o archivo** y selecciona tu malla. Prefiere la ficha técnica si incluye semestre, código, nombre, créditos y prerrequisitos. Se intenta leer tablas y mallas organizadas por columnas. Los códigos RAM se generan cuando falta una sigla. Revisa los datos y corrige las filas antes de guardar. El signo de interrogación representa créditos pendientes.

Los requisitos que no se pueden vincular no bloquean los ramos automáticamente. La lectura no interpreta todas las flechas, alternativas, porcentajes mínimos o reglas especiales. El lector reconoce texto en fotos y PDF sin texto seleccionable. La primera lectura descarga el modelo de español. Revisa el resultado antes de guardarlo. También se incluye la plantilla de Ingeniería en Infraestructura Tecnológica Duoc UC 2026 identificada por su archivo exacto. Para los dos PDF UAH de Pedagogía en Matemática 2026 se usan créditos SCT. El PDF gráfico original admite incorporar la tabla de requisitos de ese plan.

El navegador procesa el documento localmente con PDF.js 5.6.205 de Mozilla (licencia Apache 2.0 en LICENSE-pdfjs.txt). Para probarlo localmente usa un servidor HTTP o GitHub Pages.

Se utiliza Tesseract.js 7 (LICENSE-ocr.txt) y el modelo spa de jsDelivr. La lectura ocurre en el dispositivo, una página por vez. Si no se identifica la estructura, puedes consultar el texto reconocido para completar las filas.
