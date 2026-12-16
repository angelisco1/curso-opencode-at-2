# Auditoría OWASP Top 10 (2021) — `<proyecto>`

## Metadatos

| Campo | Valor |
| --- | --- |
| Proyecto auditado | `<ruta del proyecto, p. ej. packages/api>` |
| Fecha | `<yyyy-MM-dd>` |
| Alcance | `<qué se ha revisado: ficheros, capas, cambios de git>` |
| Contexto de cambios | `<resumen de los cambios pendientes revisados o «sin cambios pendientes: auditoría completa»>` |
| Metodología | `<reparto de categorías entre subagentes, revisión estática, npm audit, etc.>` |

---

## Resumen ejecutivo

<Breve descripción del estado de seguridad y de los riesgos principales.>

| Severidad | Hallazgos |
|---|---:|
| Crítica | `<n>` |
| Alta | `<n>` |
| Media | `<n>` |
| Baja | `<n>` |
| Informativa | `<n>` |
| **Total** | **`<n>`** |

**Riesgos más graves:**

1. `<Hallazgo crítico/alto y por qué es el más grave>`
2. `<...>`

### Tabla de hallazgos

| ID | Categoría OWASP | Severidad | Título | Evidencia principal |
|---|---|---|---|---|
| V-01 | `<A01 ...>` | `<Crítica/Alta/Media/Baja/Informativa>` | `<Título breve>` | `<ruta:línea>` |

---

## A01 — Broken Access Control

### V-01 — `<Severidad>`: `<Título del hallazgo>`

**Evidencia** — `<Descripción y rutas:línea. Incluye fragmentos de código relevantes.>`

```ts
// <ruta:línea>
<Fragmento de código>
```

**Impacto**

- `<Qué puede hacer un atacante y qué consecuencias tiene.>`

**Remediación**

- `<Acción concreta para corregirlo.>`

---

## A02 — Cryptographic Failures

<Si hay hallazgos, repite el bloque de V-NN de arriba. Si no los hay, escribe «Sin hallazgos explotables confirmados.» y justifica brevemente.>

---

## A03 — Injection

<Si hay hallazgos, repite el bloque de V-NN. Si no los hay, escribe «Sin hallazgos explotables confirmados.» e indica qué vectores se revisaron (SQL, XSS, comandos, etc.).>

---

## A04 — Insecure Design

<Si hay hallazgos, repite el bloque de V-NN. Puedes referenciar hallazgos de otras categorías con «Ver V-NN».>

---

## A05 — Security Misconfiguration

<Si hay hallazgos, repite el bloque de V-NN. Puedes referenciar hallazgos de otras categorías con «Ver V-NN». Incluye aquí las observaciones de configuración relevantes.>

---

## A06 — Vulnerable and Outdated Components

<Si hay hallazgos, repite el bloque de V-NN e incluye el resultado de `npm audit` con el desglose de vulnerabilidades y dependencias afectadas.>

---

## A07 — Identification and Authentication Failures

<Si hay hallazgos, repite el bloque de V-NN.>

---

## A08 — Software and Data Integrity Failures

<Si hay hallazgos, repite el bloque de V-NN.>

---

## A09 — Security Logging and Monitoring Failures

<Si hay hallazgos, repite el bloque de V-NN.>

---

## A10 — Server-Side Request Forgery (SSRF)

<Si hay hallazgos, repite el bloque de V-NN. Si no los hay, escribe «Sin hallazgo confirmado.» e indica las comprobaciones realizadas y recomendaciones preventivas si aplican.>

---

## Controles positivos observados

- `<Práctica de seguridad ya implementada correctamente y evidencia.>`

---

## Prioridad recomendada de corrección

1. **`<V-NN>`** — `<Motivo y acción inmediata.>`
2. **`<V-NN>`** — `<...>`
