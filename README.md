# Clara Desk · Mini Helpdesk

Un gestor de consultas e incidencias para practicar **atención al cliente, seguimiento de casos y desarrollo web**. Proyecto de portfolio de **Libia María López Ballesta**, estudiante de DAW.

**[Abrir demo](https://Nedrissa.github.io/mini-helpdesk/)** · [Guías de soporte](https://github.com/Nedrissa/guias-soporte) · [Proyecto MySQL](https://github.com/Nedrissa/base-datos-soporte)

## Qué puedes probar

- Registrar una consulta con asunto, persona solicitante, categoría, prioridad y descripción.
- Buscar sin distinguir tildes o mayúsculas; combinar filtros de estado, categoría y prioridad.
- Ordenar por fecha o prioridad y consultar indicadores de carga de trabajo.
- Cambiar el estado y añadir notas de seguimiento con un historial fechado.
- Recargar la página sin perder los cambios cuando el navegador permite almacenamiento local.
- Exportar una copia JSON y restaurarla, con validación y confirmación antes de sustituir datos.
- Usar el formulario con teclado y en pantallas pequeñas.

## Recorrido de demostración

1. Abre «No puedo acceder a mi cuenta».
2. Cambia el estado a **En curso** y añade una nota con las comprobaciones realizadas.
3. Registra una consulta nueva, busca su asunto y comprueba su detalle.
4. Recarga la página para verificar que se conserva.
5. Exporta una copia. Después puedes restablecer la demo e importar tu copia.

Los seis casos iniciales son ficticios. La aplicación no envía correos, no atiende llamadas y no se conecta con un CRM real.

## Ejecutar en local

Requisito: **Node.js 22 o superior**. No requiere instalar paquetes.

```bash
git clone https://github.com/Nedrissa/mini-helpdesk.git
cd mini-helpdesk
node server.mjs
```

Abre **http://127.0.0.1:4173**. También puedes usar un servidor estático de tu editor. El archivo HTML debe servirse por HTTP: abrirlo directamente con `file://` no carga los módulos de JavaScript en todos los navegadores.

```bash
node --test
```

## Tecnologías y organización

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Estructura semántica, formularios y diálogos nativos |
| `styles.css` | Diseño adaptable, estados y foco visible |
| `src/tickets.js` | Validación, filtros, historial y formato de copias |
| `src/app.js` | Interacción con el DOM y almacenamiento local |
| `tests/tickets.test.js` | Pruebas de lógica y persistencia con Node |
| `server.mjs` | Servidor de desarrollo sin dependencias externas |

HTML, CSS y JavaScript, sin frameworks ni servicios externos. La lógica del dominio está separada de la interfaz para poder probarla.

## Decisiones de diseño

- Los estados son **Abierta**, **En curso** y **Resuelta**. Una consulta resuelta se puede reabrir; el cambio queda en el historial.
- Los indicadores resumen todas las consultas. Los filtros solo cambian la lista.
- El texto introducido se inserta con `textContent`, sin interpretarlo como HTML.
- La importación valida toda la copia antes de modificar el estado y rechaza identificadores duplicados, campos desconocidos de estado e historiales incoherentes.
- Hasta 500 consultas y 100 entradas por historial: límites deliberados para una demo local.
- Si falla el almacenamiento, un aviso explica que los cambios solo siguen en memoria y recomienda exportarlos.

## Alcance

Es una **demo local de un solo navegador**, sin servidor de datos, cuentas, autenticación ni colaboración entre agentes. No introduce datos personales reales. Borrar los datos del navegador elimina la información almacenada; una exportación permite conservarla. Las pestañas simultáneas no se sincronizan: utiliza una sola pestaña para editar.

El proyecto SQL es un ejercicio independiente: esta versión del gestor **no se conecta a MySQL**. Un siguiente paso sería una API con autenticación y almacenamiento centralizado.

## Documentación y revisión

- [Lista de comprobaciones manuales](docs/comprobaciones.md).
- [Trabajo con asistencia de IA](docs/uso-ia.md).
- [Guías de atención y soporte](https://github.com/Nedrissa/guias-soporte).

## Autoría y licencia

Portfolio de Libia María López Ballesta. Implementación inicial y documentación preparadas con asistencia de IA; el objetivo es estudiar el código, probarlo y ampliar el proyecto. No se presenta como experiencia profesional ni como aplicación utilizada por clientes reales.

Licencia MIT.
