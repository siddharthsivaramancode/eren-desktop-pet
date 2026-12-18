# Watches the LEFT mouse button for the whole desktop while Eren is hiding.
# Prints one line per press:  DOWN <unix-ms>
# main.js reads those lines and brings the pet back only on 4 fast clicks in a row.
# Started hidden by main.js only while the pet is hidden, and killed when shown.
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class PetClickWatch {
  [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vKey);
}
"@

$wasDown = ([PetClickWatch]::GetAsyncKeyState(1) -band 0x8000) -ne 0
$epoch = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
[Console]::Out.WriteLine("READY " + $epoch)

while ($true) {
  $down = ([PetClickWatch]::GetAsyncKeyState(1) -band 0x8000) -ne 0
  if ($down -and -not $wasDown) {
    [Console]::Out.WriteLine("DOWN " + [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())
  }
  $wasDown = $down
  [System.Threading.Thread]::Sleep(8)
}
