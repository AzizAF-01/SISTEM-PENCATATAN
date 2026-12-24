//go:build windows

package updater

import (
	"os/exec"
	"strconv"
	"syscall"
)

const detachedProcess = 0x00000008

func launchPortableUpdater(scriptPath string, targetPID int, oldExe, newExe, tempDir string) error {
	cmd := exec.Command(
		"powershell.exe",
		"-NoProfile",
		"-NonInteractive",
		"-ExecutionPolicy", "Bypass",
		"-WindowStyle", "Hidden",
		"-File", scriptPath,
		"-TargetPid", strconv.Itoa(targetPID),
		"-OldExe", oldExe,
		"-NewExe", newExe,
		"-TempDir", tempDir,
	)
	cmd.SysProcAttr = &syscall.SysProcAttr{
		HideWindow:    true,
		CreationFlags: detachedProcess,
	}
	return cmd.Start()
}

func launchInstallerUpdater(scriptPath string, targetPID int, installerExe, tempDir string) error {
	cmd := exec.Command(
		"powershell.exe",
		"-NoProfile",
		"-NonInteractive",
		"-ExecutionPolicy", "Bypass",
		"-WindowStyle", "Hidden",
		"-File", scriptPath,
		"-TargetPid", strconv.Itoa(targetPID),
		"-InstallerExe", installerExe,
		"-TempDir", tempDir,
	)
	cmd.SysProcAttr = &syscall.SysProcAttr{
		HideWindow:    true,
		CreationFlags: detachedProcess,
	}
	return cmd.Start()
}
