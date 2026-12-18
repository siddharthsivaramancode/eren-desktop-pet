' Silent launcher for Windows. Drop a shortcut to this file in shell:startup.
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
folder = fso.GetParentFolderName(WScript.ScriptFullName)
exe = folder & "\node_modules\electron\dist\electron.exe"
If Not fso.FileExists(exe) Then
  MsgBox "Electron is not installed yet. Run 'npm install' in:" & vbCrLf & folder, 48, "Eren Scout Pet"
  WScript.Quit
End If
sh.CurrentDirectory = folder
sh.Run """" & exe & """ """ & folder & """", 0, False
