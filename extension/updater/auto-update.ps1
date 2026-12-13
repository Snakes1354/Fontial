# Turns Fontial's automatic updates on or off (a Windows scheduled task for your account only).
param([switch]$Off)

$ErrorActionPreference = 'Stop'
$TaskName = 'Fontial Auto Update'
$Updater = Join-Path $PSScriptRoot 'update-fontial.ps1'

if ($Off) {
  Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
  schtasks.exe /Delete /TN $TaskName /F 2>$null | Out-Null
  Write-Host 'Automatic updates are OFF. You can still double-click "Update Fontial" any time.'
  return
}

$taskArgs = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Updater`" -Quiet"
try {
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $taskArgs
  # every 3 hours, starting in a minute; if the PC was off or asleep, run as soon as it's back
  $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Hours 3) -RepetitionDuration (New-TimeSpan -Days 3650)
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
  Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Description 'Keeps the Fontial Chrome extension up to date.' -Force | Out-Null
} catch {
  # fallback for PCs where the PowerShell task commands aren't available
  schtasks.exe /Create /TN $TaskName /SC HOURLY /MO 3 /TR "powershell.exe $taskArgs" /F | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Couldn't create the scheduled task: $($_.Exception.Message)" }
}
Write-Host 'Automatic updates are ON. Fontial will check for updates every 3 hours and install them by itself.'
Write-Host 'Checking for an update right now...'
& $Updater
