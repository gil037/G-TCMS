# Frontend G-TCMS untuk GitHub Pages

Salin ISI folder `docs/` ke folder `docs/` pada repository GitHub `gil037/G-TCMS`.

Sebelum commit, isi URL Web App `/exec` pada `docs/config.js`. Pastikan Pages menggunakan branch `main` dan folder `/docs`.

File `source/` berisi template frontend yang dipakai untuk menghasilkan halaman statis. `scripts/build_pages.mjs` digunakan bila template UI diubah dan perlu membangun ulang `docs/index.html` serta `docs/self.html`.
