' Starts the relay with no console window. Used by the Windows Startup shortcut.
Set fileSystem = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")
relayFolder = fileSystem.GetParentFolderName(WScript.ScriptFullName)
shell.Run "node """ & relayFolder & "\server.js""", 0, False
