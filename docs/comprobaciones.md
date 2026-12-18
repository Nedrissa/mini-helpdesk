# Comprobaciones manuales

Estas comprobaciones complementan `node --test`.

| Caso | Acción | Resultado esperado |
| --- | --- | --- |
| Alta | Crear una consulta válida | Se muestra en la lista y aumenta el contador |
| Obligatorios | Enviar el formulario vacío | El navegador señala los campos pendientes |
| Búsqueda | Buscar `LUCIA` | Encuentra a Lucía, aunque se omita la tilde |
| Filtros | Combinar estado y prioridad | Solo aparecen consultas que cumplen ambos |
| Sin resultados | Buscar `zzsinresultado` | Aparece un mensaje y un botón para limpiar filtros |
| Seguimiento | Cambiar estado y añadir una nota | Ambos eventos aparecen fechados en el historial |
| Texto seguro | Registrar `<script>alert(1)</script>` como asunto | Se muestra como texto y no se ejecuta |
| Persistencia | Recargar tras un cambio | El cambio permanece si el almacenamiento está permitido |
| Exportación | Exportar JSON | Descarga un archivo con versión y consultas |
| Importación | Importar una copia válida | Pide confirmación y restaura el contenido |
| Copia dañada | Importar un archivo que no sea JSON válido | Muestra un error y conserva las consultas actuales |
| Cancelar | Cancelar la restauración o el reinicio | No modifica los datos |
| Teclado | Navegar con Tab, abrir un diálogo y usar Escape | Foco visible; el diálogo se cierra y recupera el foco |
| Pantalla pequeña | Probar a 390 px de ancho | Formularios y filtros caben; la tabla permite desplazamiento horizontal |

El historial de GitHub Actions muestra las comprobaciones automáticas que efectivamente se han ejecutado. Esta lista describe resultados esperados, no certifica por sí sola todas las plataformas o navegadores.
