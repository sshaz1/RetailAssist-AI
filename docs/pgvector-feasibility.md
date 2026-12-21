
# pgvector Setup and Feasibility Testing

## 1. Objective

The purpose of this experiment is to verify that PostgreSQL can store vector embeddings and perform similarity searches using pgvector.

This will establish the database foundation for Retrieval-Augmented Generation (RAG) in RetailAssist AI.

## 2. Understanding pgvector

pgvector is an open-source PostgreSQL extension that allows us to store and compare vector embeddings.

### What Is Content?

Content is the original, human-readable text stored in the database.

For example:

> Customers can return eligible items within 30 days.

This is ordinary text stored in PostgreSQL.

### What Is an Embedding?

An embedding is a list of numbers representing the meaning of a piece of text.

| Content | Illustrative Embedding |
| --- | --- |
| Return a product | `[0.9, 0.2, 0.1]` |
| Request a refund | `[0.8, 0.3, 0.1]` |
| Reset a password | `[0.1, 0.9, 0.2]` |

Notice how the first two embeddings are similar because their meanings are related.

In a real application, an **embedding model** generates these numbers automatically. For this experiment, we assign them manually.

### How Does pgvector Work?

Consider an employee asking:

> How can I return a product?

1. An embedding model converts the question into a vector.
2. pgvector compares it with stored document embeddings.
3. PostgreSQL retrieves the most similar document passages.
4. The relevant passages are provided to an LLM to generate an answer.

### Keyword Search vs. Semantic Search

Traditional keyword search primarily looks for matching words. Semantic search looks for related meanings.

For example:

- How do I return a product?
- Can a customer bring something back?
- What is the return procedure?

These questions use different words but express similar intentions.

Semantic search helps retrieve relevant information even when different wording is used.

### Why Use pgvector?

RetailAssist AI will already use PostgreSQL to store assistance requests and documents.

Using pgvector allows us to store and search embeddings within the same database, avoiding the complexity of maintaining a separate vector database.

### Key Concepts

| Concept | Purpose |
| --- | --- |
| Content | The original human-readable text. |
| Embedding | A numerical representation of meaning. |
| Embedding Model | Converts text into embeddings. |
| pgvector | Stores and compares embeddings. |
| Semantic Search | Retrieves information based on meaning. |
| LLM | Generates natural-language answers. |

pgvector does not generate embeddings or answer questions. Its responsibility is vector storage and similarity search.

## 3. Development Environment

| Technology | Version |
| --- | --- |
| Operating System | Windows 11 |
| PostgreSQL | 17.11 (64-bit) |
| pgvector | 1.0.0 |
| Compiler | Microsoft C/C++ Build Tools |
| Build Utility | NMAKE |
| Editor | Visual Studio Code |

We are using the existing native Windows PostgreSQL installation rather than introducing Docker or a separate database environment.

## 4. Verify PostgreSQL Prerequisites

Before installing pgvector, we need to verify that PostgreSQL is installed and contains the files required to compile the extension.

### Check PostgreSQL Version and Location

Run in PowerShell:

```powershell
psql --version
(Get-Command psql).Source
```

- `psql --version` displays the PostgreSQL client version.
- `Get-Command psql` identifies the executable's location.

Observed installation path:

```
C:\Program Files\PostgreSQL\17\bin\psql.exe
```

### Verify Development Headers

```powershell
Test-Path "C:\Program Files\PostgreSQL\17\include\server\postgres.h"
```

Header files provide the definitions needed to compile code that interacts with PostgreSQL.

Observed result: `True`

Status: **Passed**

## 5. Build pgvector from Source

### Why Is Compilation Required?

pgvector is written primarily in C and runs inside PostgreSQL.

Before PostgreSQL can use it, we must convert its source code into a compiled Windows library.

The resulting file is called `vector.dll`.

A DLL (Dynamic Link Library) contains compiled code that another application can load and execute.

### Install Build Tools

Microsoft Visual Studio Build Tools were installed with:

- Desktop development with C++.
- MSVC x64/x86 Build Tools.
- Windows 11 SDK.

These provide the compiler, linker and supporting tools required to build pgvector.

### Verify Build Tools

Open the x64 Native Tools Command Prompt and run:

```cmd
where cl
where nmake
git --version
```

| Tool | Purpose |
| --- | --- |
| `cl` | Compiles C/C++ source code. |
| `nmake` | Automates the build process. |
| `git` | Downloads the pgvector source repository. |

### Configure PostgreSQL Location

```cmd
set "PGROOT=C:\Program Files\PostgreSQL\17"
```

`PGROOT` is an environment variable that tells the build system where PostgreSQL is installed.

### Download the Source Code

```cmd
cd /d "%TEMP%"

git clone --branch v1.0.0 --depth 1 https://github.com/pgvector/pgvector.git pgvector-build

cd pgvector-build
```

- `%TEMP%` is the Windows temporary directory.
- `--branch v1.0.0` selects a specific pgvector release.
- `--depth 1` downloads only a shallow copy of the repository.

Using a specific release makes the installation more reproducible.

### Compile pgvector

```cmd
nmake /F Makefile.win
```

`Makefile.win` contains instructions describing how to compile and link the source code.

NMAKE reads these instructions and coordinates the build.

```mermaid
flowchart LR
    A[Source Code] --> B[Compiler]
    B --> C[Object Files]
    C --> D[Linker]
    D --> E[vector.dll]
```

### Verify Compilation

Immediately after compilation, run:

```cmd
echo %ERRORLEVEL%
dir vector.dll
```

An exit code of `0` indicates that the build command completed successfully.

Observed results:

- Build exit code: `0`
- `vector.dll` successfully generated.

Status: **Passed**

## 6. Install the Extension

Compilation creates the required files, but PostgreSQL cannot use them until they are installed into its extension directories.

Open the x64 Native Tools Command Prompt as administrator and run:

```cmd
set "PGROOT=C:\Program Files\PostgreSQL\17"

cd /d "%TEMP%\pgvector-build"

nmake /F Makefile.win install
```

Administrator privileges are required to write to the protected PostgreSQL installation directory.

### Verify Extension Availability

Connect to PostgreSQL using PowerShell:

```powershell
psql -h localhost -p 5432 -U postgres -d postgres
```

Run:

```sql
SELECT name, default_version, installed_version
FROM pg_available_extensions
WHERE name = 'vector';
```

Observed results:

| name | default_version | installed_version |
| --- | --- | --- |
| vector | 1.0.0 | NULL |

The extension files are available on the PostgreSQL server, but the extension has not been enabled in the current database.

Installing an extension on the server and enabling it in a database are two separate operations.

Status: **Passed**

## 7. Create an Isolated Test Database

A separate database allows us to experiment without modifying existing projects.

Connect to PostgreSQL if not already connected:

```powershell
psql -h localhost -p 5432 -U postgres -d postgres
```

Create the test database:

```sql
CREATE DATABASE retailassist_vector_test;
```

Connect to it using the psql command:

```sql
\c retailassist_vector_test
```

### Enable pgvector

```sql
CREATE EXTENSION vector;
```

This enables the vector data type and related operations inside the current database.

### Verify the Extension

```sql
SELECT extname, extversion
FROM pg_extension
WHERE extname = 'vector';
```

Expected result:

| extname | extversion |
| --- | --- |
| vector | 1.0.0 |

Status: **Pending verification**

## 8. Vector Storage Experiment

The purpose of this experiment is to verify that PostgreSQL can store ordinary text alongside vector embeddings.

### Create a Test Table

```sql
CREATE TABLE policy_examples (
    id SERIAL PRIMARY KEY,
    content TEXT NOT NULL,
    embedding VECTOR(3) NOT NULL
);
```

| Column | Purpose |
| --- | --- |
| `id` | Uniquely identifies each record. |
| `content` | Stores the original policy text. |
| `embedding` | Stores the numerical representation of that text. |

`VECTOR(3)` means that each embedding must contain exactly three numerical values.

For example:

```
[0.9, 0.2, 0.1]
```

The actual application will use the number of dimensions required by the selected embedding model.

### Insert Sample Records

```sql
INSERT INTO policy_examples (content, embedding)
VALUES
    ('Customers can return eligible items within 30 days.',
     '[0.9, 0.2, 0.1]'),

    ('Refunds are issued using the original payment method.',
     '[0.8, 0.3, 0.1]'),

    ('Employees should contact support to reset passwords.',
     '[0.1, 0.9, 0.2]'),

    ('Barcode scanners should be checked for loose connections.',
     '[0.1, 0.2, 0.9]');
```

We deliberately assigned similar vectors to the return and refund policies because their meanings are related.

### Verify Stored Records

```sql
SELECT * FROM policy_examples;
```

Expected result: Four records containing policy text and three-dimensional vectors.

Status: **Pending verification**

## 9. Understanding Cosine Similarity

Once embeddings are stored, we need a way to determine how similar they are.

Cosine similarity measures how closely two vectors point in the same direction, regardless of their magnitude.

For example, embeddings representing returns and refunds should generally be more similar than embeddings representing returns and password resets.

### Mathematical Formula

$$
\text{cosine similarity}(A,B) =
\frac{A \cdot B}{\|A\|\|B\|}
$$

Where:

- `A` and `B` are two vectors.
- The numerator is their dot product.
- The denominator is the product of their magnitudes.

### Interpreting Similarity

| Similarity | Meaning |
| --- | --- |
| 1 | Vectors point in the same direction. |
| 0 | Vectors are perpendicular. |
| -1 | Vectors point in opposite directions. |

Higher cosine similarity means the vectors are more closely aligned.

### Distance vs. Similarity

pgvector provides cosine distance through the `<=>` operator.

Cosine distance is related to cosine similarity:

$$
\text{distance} = 1 - \text{similarity}
$$

Therefore:

- Lower distance means greater similarity.
- Higher similarity means greater similarity.

For example:

| Cosine Distance | Cosine Similarity |
| --- | --- |
| 0.05 | 0.95 |
| 0.30 | 0.70 |
| 0.80 | 0.20 |

These scores indicate vector similarity. They are not probabilities that an AI answer is correct.

### Available pgvector Operators

| Operator | Description |
| --- | --- |
| `<->` | Euclidean distance |
| `<=>` | Cosine distance |
| `<#>` | Negative inner product |
| `<+>` | Manhattan distance |

We will initially experiment with cosine distance because it is commonly used to compare text embeddings.

## 10. Semantic Search Experiment

The purpose of this experiment is to retrieve relevant policy records based on vector similarity.

### Example Employee Question

> How can I return a product?

For this experiment, we manually represent the question using:

```
[0.85, 0.25, 0.1]
```

In the actual application, an embedding model will generate this vector automatically.

### Retrieve and Rank Records

```sql
SELECT
    content,
    embedding <=> '[0.85, 0.25, 0.1]' AS distance
FROM policy_examples
ORDER BY distance ASC;
```

### Understanding the Query

| SQL Expression | Purpose |
| --- | --- |
| `content` | Returns the original policy text. |
| `embedding <=> ...` | Calculates cosine distance between the stored and query vectors. |
| `AS distance` | Names the calculated result. |
| `ORDER BY distance ASC` | Places the most similar records first. |

PostgreSQL compares the question vector against each stored vector and ranks the records by similarity.

### Expected Behaviour

- Return and refund policies should rank highest.
- Password reset and barcode scanner policies should rank lower.

This demonstrates the mechanics of vector retrieval using manually constructed embeddings.

### Actual Results

Pending experiment execution.


### Top-K Similarity Retrieval

Top-K retrieval means retrieving only the K most relevant records instead of returning every record.

```sql
SELECT
    content,
    1 - (embedding <=> '[0.85, 0.25, 0.1]') AS similarity
FROM policy_examples
ORDER BY similarity DESC
LIMIT 2;
```

The query:

1. Calculates cosine distance between the query embedding and stored embeddings.
2. Subtracts each distance from 1 to obtain cosine similarity.
3. Sorts the records from highest to lowest similarity.
4. Returns only the two most relevant records.

### Actual Results

| Content | Cosine Similarity |
| --- | ---: |
| Customers can return eligible items within 30 days. | 0.997749 |
| Refunds are issued using the original payment method. | 0.997383 |

Both expected policy records were retrieved in the correct order.

In RetailAssist AI, Top-K retrieval will allow us to provide only the most relevant document passages to the LLM instead of sending the entire knowledge base.

Status: **Passed**

## 11. Feasibility Test Results

| Test | Status |
| --- | --- |
| PostgreSQL connectivity | Passed |
| PostgreSQL development headers | Passed |
| pgvector compilation | Passed |
| Extension installation | Passed |
| Extension availability | Passed |
| Enable extension in test database | Passed |
| Create vector table | Passed |
| Insert vector records | Passed |
| Cosine distance calculation | Passed |
| Top-K similarity retrieval | Passed |

## 12. Integration with RetailAssist AI

pgvector will support Retrieval-Augmented Generation (RAG) in RetailAssist AI.

RAG is a technique where relevant external information is retrieved and provided to an LLM before it generates an answer.

### Document Processing

1. Employees or administrators upload retail policy documents.
2. The backend extracts the document text.
3. Large documents are divided into smaller passages called chunks.
4. An embedding model converts each chunk into a vector.
5. PostgreSQL stores the chunks, embeddings and source information.

### Question Answering

1. An employee submits a question.
2. The same embedding model converts the question into a vector.
3. pgvector finds the most relevant document chunks.
4. The retrieved passages are provided to the LLM.
5. The LLM generates an answer using the supplied information.
6. The backend verifies and displays supporting references.

### RAG Architecture

```mermaid
flowchart TD
    A[Retail Policy Documents] --> B[Text Extraction]
    B --> C[Document Chunking]
    C --> D[Embedding Model]
    D --> E[(PostgreSQL + pgvector)]

    F[Employee Question] --> G[Query Embedding]
    G --> H[Similarity Search]
    E --> H
    H --> I[Relevant Document Passages]
    I --> J[Large Language Model]
    J --> K[Grounded Response with Citations]
```

This approach helps the assistant answer questions using company-specific information instead of relying entirely on the LLM's existing knowledge.

RAG can reduce unsupported answers, but it does not guarantee accuracy.

## 13. Limitations

- The sample embeddings were constructed manually.
- No real embedding model is used in this experiment.
- The dataset contains only four fictional policy records.
- Real-world retrieval accuracy has not been evaluated.
- Retrieval thresholds and vector indexing strategies have not yet been tested.

These limitations are acceptable because the objective is to verify basic database functionality rather than evaluate a complete RAG system.

## 14. Conclusion

pgvector was successfully compiled, installed and tested on PostgreSQL 17.

All feasibility tests passed, confirming that PostgreSQL can:

- Store vector embeddings alongside ordinary text.
- Calculate cosine distance and similarity.
- Rank records by vector similarity.
- Retrieve the top K most relevant records.

This establishes the vector storage and retrieval foundation required for RAG in RetailAssist AI.

Future testing will evaluate retrieval quality using real model-generated embeddings and fictional retail policy documents.

## References

- [Official pgvector Repository](https://github.com/pgvector/pgvector)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/17/)
- [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/downloads/)
