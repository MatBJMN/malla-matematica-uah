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

Elige **Importar PDF o archivo** y abre una malla con texto seleccionable. Prefiere la ficha técnica si incluye semestre, código, nombre, créditos y prerrequisitos. Se intenta leer tablas y mallas organizadas por columnas. Los códigos RAM se generan cuando falta una sigla. Revisa los datos y corrige las filas antes de guardar. El signo de interrogación representa créditos pendientes.

Los requisitos que no se pueden vincular no bloquean los ramos automáticamente. La lectura no interpreta todas las flechas, alternativas, porcentajes mínimos o reglas especiales. Las imágenes y escaneos requieren OCR previo, salvo la plantilla de Ingeniería en Infraestructura Tecnológica Duoc UC 2026 identificada por su archivo exacto. Para los dos PDF UAH de Pedagogía en Matemática 2026 se usan créditos SCT. El PDF gráfico original admite incorporar la tabla de requisitos de ese plan.

El navegador procesa el documento localmente con PDF.js 5.6.205 de Mozilla (licencia Apache 2.0 en LICENSE-pdfjs.txt). Para probarlo localmente usa un servidor HTTP o GitHub Pages.

## Vivo Duoc

Pulsa **Importar desde Vivo Duoc** y abre el enlace oficial a Progreso Académico. Inicia sesión solo en Duoc. Copia la vista completa de Mi progreso académico, sin filtros, hasta la versión del plan. Regresa, pega y revisa antes de guardar. También puedes copiar Malla académica para obtener créditos. El portal no comparte automáticamente su sesión. La importación es manual y reemplaza la malla si la confirmas. Descarga antes un respaldo si tienes cambios propios.

Para Ingeniería en Infraestructura Tecnológica 1446815 versión 15 se incluyen los 33 obligatorios y los requisitos resaltados por Vivo. Los optativos dependen de la elección del estudiante. En otros planes revisa créditos y requisitos porque el texto no incluye las relaciones visuales. Usa el portal oficial para decidir la inscripción. Compartir sin avance excluye los estados, pero conserva los nombres de ramos y optativos elegidos.
