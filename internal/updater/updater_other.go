//go:build !windows

package updater

import "fmt"

func launchPortableUpdater(scriptPath string, targetPID int, oldExe, newExe, tempDir string) error {
	return fmt.Errorf("auto-update hanya didukung di Windows")
}

func launchInstallerUpdater(scriptPath string, targetPID int, installerExe, tempDir string) error {
	return fmt.Errorf("auto-update hanya didukung di Windows")
}
