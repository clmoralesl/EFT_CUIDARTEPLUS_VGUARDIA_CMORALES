# Actualiza el índice y exporta el informe a PDF con Microsoft Word.
$base = Join-Path $PSScriptRoot "ET_001V_GRUPO_X"
$word = New-Object -ComObject Word.Application
$word.Visible = $false
$doc = $word.Documents.Open("$base.docx")
foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
foreach ($n in -20, -21) { $e = $doc.Styles.Item($n); $e.Font.Name = "Arial"; $e.Font.Size = 11; $e.ParagraphFormat.SpaceAfter = 0 }
foreach ($toc in $doc.TablesOfContents) { $toc.Update() }
$doc.Save()
$doc.ExportAsFixedFormat("$base.pdf", 17)
"paginas: " + $doc.ComputeStatistics(2)
$doc.Close($false)
$word.Quit()
