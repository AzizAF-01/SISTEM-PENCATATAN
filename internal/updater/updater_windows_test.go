//go:build windows

package updater

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"testing"
	"time"
)

func TestLaunchPortableUpdaterReplacesAndRelaunches(t *testing.T) {
	buildDir := t.TempDir()
	srcPath := filepath.Join(buildDir, "main.go")
	builtExe := filepath.Join(buildDir, "new-app.exe")

	markerSrc := `package main

import "os"

func main() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	_ = os.WriteFile(exe+".marker", []byte("relaunched"), 0o644)
}
`
	if err := os.WriteFile(srcPath, []byte(markerSrc), 0o644); err != nil {
		t.Fatalf("failed to write test binary source: %v", err)
	}

	buildCmd := exec.Command("go", "build", "-ldflags", "-H=windowsgui", "-o", builtExe, srcPath)
	if out, err := buildCmd.CombinedOutput(); err != nil {
		t.Fatalf("failed to build test binary: %v\n%s", err, string(out))
	}

	appDir := t.TempDir()
	oldExe := filepath.Join(appDir, "sistem-pencatatan.exe")
	if err := os.WriteFile(oldExe, []byte("old-version"), 0o755); err != nil {
		t.Fatalf("failed to write dummy old exe: %v", err)
	}

	updateTempDir, err := os.MkdirTemp("", "sistem-pencatatan-updater-test-*")
	if err != nil {
		t.Fatalf("failed to create update temp dir: %v", err)
	}
	t.Cleanup(func() {
		_ = os.RemoveAll(updateTempDir)
	})

	newBytes, err := os.ReadFile(builtExe)
	if err != nil {
		t.Fatalf("failed to read built binary: %v", err)
	}
	newExe := filepath.Join(updateTempDir, "new-app.exe")
	if err := os.WriteFile(newExe, newBytes, 0o755); err != nil {
		t.Fatalf("failed to copy new exe to temp dir: %v", err)
	}

	scriptPath := filepath.Join(updateTempDir, "apply-update.ps1")
	if err := os.WriteFile(scriptPath, []byte(BuildPortableUpdaterScript()), 0o600); err != nil {
		t.Fatalf("failed to write updater script: %v", err)
	}

	dummyProc := exec.Command("cmd.exe", "/C", "exit", "0")
	dummyProc.SysProcAttr = &syscall.SysProcAttr{
		HideWindow:    true,
		CreationFlags: createNoWindow,
	}
	if err := dummyProc.Start(); err != nil {
		t.Fatalf("failed to start dummy process: %v", err)
	}
	targetPID := dummyProc.Process.Pid

	if err := launchPortableUpdater(scriptPath, targetPID, oldExe, newExe, updateTempDir); err != nil {
		_ = dummyProc.Wait()
		t.Fatalf("launchPortableUpdater failed: %v", err)
	}
	_ = dummyProc.Wait()

	markerPath := oldExe + ".marker"
	backupExePath := oldExe + ".old"
	deadline := time.Now().Add(20 * time.Second)

	for time.Now().Before(deadline) {
		markerData, markerErr := os.ReadFile(markerPath)
		_, tempErr := os.Stat(updateTempDir)
		_, oldBackupErr := os.Stat(backupExePath)

		if markerErr == nil && string(markerData) == "relaunched" && os.IsNotExist(tempErr) && os.IsNotExist(oldBackupErr) {
			return
		}
		time.Sleep(200 * time.Millisecond)
	}

	errLogBytes, errLogErr := os.ReadFile(filepath.Join(updateTempDir, "update-error.log"))
	markerData, markerErr := os.ReadFile(markerPath)
	_, tempErr := os.Stat(updateTempDir)
	_, oldBackupErr := os.Stat(backupExePath)

	t.Fatalf(
		"portable updater did not complete within timeout: markerErr=%v marker=%q tempDirExists=%v backupOldExists=%v updateErrorLogErr=%v updateErrorLog=%q",
		markerErr, string(markerData), !os.IsNotExist(tempErr), !os.IsNotExist(oldBackupErr), errLogErr, string(errLogBytes),
	)
}
