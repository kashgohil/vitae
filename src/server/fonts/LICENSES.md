# Resume font licences

These files ship in the server bundle and are subset-embedded into exported PDFs.
Do not add a face without recording its licence here.

Times New Roman and Arial are not shipped. They use PDF Standard-14
(Times-Roman / Helvetica) and the recruiter's installed copies in Word.

| Face id | Files | Shipped family | Licence | Source |
|---------|-------|----------------|---------|--------|
| `georgia` | `georgia-{regular,bold}.ttf` | Gelasio (metric-compatible with Georgia) | SIL Open Font License 1.1 | [Sorkin Type / Google Fonts](https://github.com/google/fonts/tree/main/ofl/gelasio) |
| `cambria` | `cambria-{regular,bold}.ttf` | Caladea (metric-compatible with Cambria) | SIL Open Font License 1.1 | [Huerta Tipográfica / Google Fonts](https://github.com/google/fonts/tree/main/ofl/caladea) |
| `calibri` | `calibri-{regular,bold}.ttf` | Carlito (metric-compatible with Calibri) | SIL Open Font License 1.1 | [tyPoland / Google Fonts](https://github.com/google/fonts/tree/main/ofl/carlito) |
| `verdana` | `verdana-{regular,bold}.ttf` | DejaVu Sans (metric-compatible substitute for Verdana) | Bitstream Vera Fonts Licence (free to redistribute; not OFL) | [DejaVu Fonts](https://dejavu-fonts.github.io/) |
| `source-serif` | `source-serif-{regular,bold}.ttf` | Source Serif 4 | SIL Open Font License 1.1 | [Adobe](https://github.com/adobe-fonts/source-serif) |
| `eb-garamond` | `eb-garamond-{regular,bold}.ttf` | EB Garamond | SIL Open Font License 1.1 | [Georg Duffner / Octavio Pardo](https://github.com/octaviopardo/EBGaramond12) |
| `newsreader` | `newsreader-{regular,bold}.ttf` | Newsreader | SIL Open Font License 1.1 | [Production Type](https://github.com/productiontype/Newsreader) |
| `ibm-plex-sans` | `ibm-plex-sans-{regular,bold}.ttf` | IBM Plex Sans | SIL Open Font License 1.1 | [IBM](https://github.com/IBM/plex) |
| `inter` | `inter-{regular,bold}.ttf` | Inter | SIL Open Font License 1.1 | [Rasmus Andersson](https://github.com/rsms/inter) |

Preview WOFF2 files under `public/fonts/` are the same families (variable
builds where they exist; static regular/bold otherwise). Inter's preview
file is the UI face already shipped as `public/fonts/inter-variable.woff2`.

Verdana has no widely redistributed OFL twin. DejaVu Sans is the usual
metric-compatible substitute and its Bitstream Vera licence allows
embedding and redistribution; the name "Bitstream" / "Vera" is reserved.

Full SIL OFL text: https://scripts.sil.org/OFL
Bitstream Vera licence: https://dejavu-fonts.github.io/License.html
