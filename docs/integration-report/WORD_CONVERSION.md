# Word book conversion

Keep all files together. Install Pandoc and run from this directory:

```sh
pandoc Integration_Report.md --from=markdown --resource-path=. -o Simulations_of_the_Firm.docx
```

The manuscript contains a static contents list and chapter-based index. For a dynamic Word TOC, remove the static contents list and insert References > Table of Contents > Automatic Table. Heading 1 marks parts and back matter; Heading 2 marks chapters. Update fields after editing. For a page-number index, mark entries with References > Mark Entry and insert an index. SVG support varies by converter; PNG alternatives are supplied if necessary. The references include provisional bibliographic metadata that should be verified before publication.

Revision 3 includes Part III and a new PNG/SVG architecture diagram. For automatic TOC generation, remove the static contents section before running Pandoc with --toc --toc-depth=2. Update the Word TOC fields after opening.
