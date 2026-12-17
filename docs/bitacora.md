## Decisiones tomadas durante el desarrollo

| Tarea | Trabajo realizado con IA | Veredicto | Verificación |
|---|---|---|---|
| Organización del proyecto | Revisamos la estructura y diferenciamos la aplicación de las carpetas de referencia (`demoVivo` y `feria-andina-ci`). | Aceptado | Inspección de la estructura del repositorio. |
| Configuración de PostgreSQL | Resolvimos los problemas de conexión configurando las variables de entorno de la terminal, sin modificar el código de las pruebas. | Ajustado | Ejecución satisfactoria de las pruebas de API. |
| Pruebas automatizadas | Revisamos y ejecutamos pruebas de API y frontend. | Aceptado | 19 pruebas de API y 8 de frontend aprobadas. |
| Aislamiento entre cooperativas | Creamos una segunda cooperativa de prueba y comprobamos que no pudiera acceder a los pedidos de la otra. | Aceptado | Pruebas de integración y comprobación manual con ambas cuentas. |
| Uso de la skill `revisar-acceso` | Se utilizó `.agents/skills/revisar-acceso/SKILL.md` para revisar el aislamiento entre cooperativas en los endpoints de productos y pedidos, y cómo el código obtiene y controla la cooperativa. | No se encontraron problemas de aislamiento en las rutas revisadas. | Inspección de `api/src/productos.ts`, `api/src/pedidos.ts`, `api/src/auth.ts` y las pruebas existentes en `api/src/api.integration.test.ts`; comparación con `main` sin cambios en los archivos de endpoints. Las pruebas fueron inspeccionadas, no ejecutadas. No se modificó el código de la aplicación. |
| Funcionamiento del MVP | Probamos catálogo, publicación de productos, stock, carrito, pedidos y preparación de pedidos. | Aceptado | Recorrido manual de las funcionalidades. |
| Diseño adaptable | Revisamos la visualización del sistema en pantallas de dispositivos móviles. | Aceptado | Comprobación visual con Chrome DevTools a 393 px. |
| Uso de asistentes de IA | Ajustamos el rol de ChatGPT para actuar como copiloto técnico y traductor de las propuestas de Copilot. | Ajustado | Revisión de propuestas y comprobación de resultados. |
| Alcance del trabajo | Descartamos propuestas de tareas adicionales que no estaban contempladas en la consigna. | Descartado | Comparación de las propuestas con los requisitos del proyecto. |

## Reflexión del equipo

- **Decisión técnica que volveríamos a tomar:** utilizar IA como apoyo durante el desarrollo y verificar las propuestas mediante pruebas antes de incorporarlas al proyecto.

- **Decisión que cambiaríamos:** desde el comienzo habríamos definido mejor el rol de ChatGPT como asistente técnico y traductor, para interpretar las respuestas, explicaciones y propuestas de código de Copilot. También habríamos establecido instrucciones más precisas para mantener el foco en la consigna y evitar tareas innecesarias.

- **Qué llevaríamos a un equipo real:** utilizar agentes de IA como herramientas de apoyo, comprender sus propuestas antes de aceptarlas y mantener el control de las decisiones técnicas.