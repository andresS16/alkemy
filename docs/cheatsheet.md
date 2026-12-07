# Cheatsheet del equipo

## Prompts que funcionaron

| Para qué | Instrucción utilizada |
|---|---|
| Analizar el proyecto | Revisar la estructura de `plantilla`, `feria-andina-ci` y `demoVivo`. Identificar qué se puede reutilizar y qué falta, sin modificar archivos. |
| Controlar los cambios | Respetar la consigna y los archivos existentes. No crear, modificar ni eliminar archivos sin autorización. |
| Revisar propuestas de Copilot | Explicar qué propone Copilot, para qué sirve y si es necesario para cumplir la consigna. |

## Comandos utilizados

| Comando | Qué hace |
|---|---|
| `npm.cmd run dev` | Inicia el servidor de desarrollo. |
| `npm.cmd test` | Ejecuta las pruebas automatizadas. |
| `git status --short --branch` | Muestra el estado de los archivos y la rama de Git. |
| `git ls-files` | Muestra los archivos registrados en Git. |
| `Get-Content .\docs\bitacora.md` | Permite consultar el contenido de un archivo desde PowerShell. |

## Reglas para trabajar con agentes de IA

- Respetar la consigna y sus requisitos.
- Leer y respetar las instrucciones de `AGENTS.md`.
- No modificar archivos ni dependencias sin autorización.
- No agregar funcionalidades o tareas que no fueron solicitadas.
- Revisar las propuestas antes de incorporarlas.
- Comprobar los cambios mediante pruebas.

## Errores típicos de la IA que detectamos

| Error | Cómo lo detectamos | Cómo lo evitamos |
|---|---|---|
| Proponer tareas adicionales | Las propuestas se alejaban de la consigna. | Dar instrucciones precisas y limitar el trabajo a los requisitos. |
| Interpretar incorrectamente las propuestas de Copilot | No siempre quedaba claro qué cambios proponía o para qué servían. | Utilizar ChatGPT para traducirlas y explicarlas. |
| Dar por válido un resultado sin evidencia | Una propuesta no demuestra que el cambio funcione. | Revisar el código y ejecutar las pruebas. |