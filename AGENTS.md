## Architecture
- Use TanStack Start file routes with leaf-specific metadata for every academic section.
- Organize `src/components/emimood` by atomic design (atoms, molecules, organisms, templates, pages, data, utils) with one component per file and an index barrel per folder.
- Authenticate and fetch all academic/university data exclusively from the FastAPI backend (`VITE_API_URL`) using HttpOnly refresh cookies (`credentials: "include"`) and in-memory access tokens.
- Store only UI preferences (such as theme) and a lightweight session hint in browser storage.
