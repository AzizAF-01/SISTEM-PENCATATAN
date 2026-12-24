package updater

import (
	"archive/zip"
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestIsNewerVersion(t *testing.T) {
	cases := []struct {
		current string
		latest  string
		want    bool
	}{
		{"v0.2.0", "v0.3.0", true},
		{"v0.2.0", "v1.0.0", true},
		{"v0.2.0", "v0.2.1", true},
		{"0.2.0", "v0.2.1", true},
		{"v0.2.0", "v0.2.0", false},
		{"v0.3.0", "v0.2.9", false},
		{"v0.3.0-beta.1", "v0.3.0", true},
		{"v0.3.0", "v0.3.0-beta.1", false},
		{"v0.3.0-alpha.1", "v0.3.0-beta.1", true},
		{"dev", "v0.2.0", true},
		{"", "v0.2.0", true},
		{"v0.2.0", "not-semver", false},
	}

	for _, tc := range cases {
		got := IsNewerVersion(tc.current, tc.latest)
		if got != tc.want {
			t.Errorf("IsNewerVersion(%q, %q) = %v, want %v", tc.current, tc.latest, got, tc.want)
		}
	}
}

func TestParseSHA256Sums(t *testing.T) {
	h1 := strings.Repeat("a", 64)
	h2 := strings.Repeat("B", 64)
	raw := "\xef\xbb\xbf# comment line\r\n" +
		h1 + "  sistem-pencatatan-v0.3.0-windows-amd64-portable.zip\r\n" +
		h2 + " *dist-release/sistem-pencatatan-v0.3.0-windows-amd64-installer.exe\r\n" +
		"invalid-line\r\n"

	parsed := ParseSHA256Sums(raw)
	if parsed["sistem-pencatatan-v0.3.0-windows-amd64-portable.zip"] != h1 {
		t.Fatalf("unexpected hash for portable zip: %q", parsed["sistem-pencatatan-v0.3.0-windows-amd64-portable.zip"])
	}
	if parsed["sistem-pencatatan-v0.3.0-windows-amd64-installer.exe"] != strings.ToLower(h2) {
		t.Fatalf("unexpected hash for installer exe: %q", parsed["sistem-pencatatan-v0.3.0-windows-amd64-installer.exe"])
	}
	if len(parsed) != 2 {
		t.Fatalf("expected 2 entries, got %d", len(parsed))
	}
}

func TestCheckForUpdates(t *testing.T) {
	tempDir := t.TempDir()
	writableExe := filepath.Join(tempDir, "sistem-pencatatan.exe")

	t.Run("selects portable zip when writable and update available", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path != "/repos/AzizAF-01/SISTEM-PENCATATAN/releases/latest" {
				http.NotFound(w, r)
				return
			}
			_ = json.NewEncoder(w).Encode(githubRelease{
				TagName:     "v0.3.0",
				Name:        "Sistem Pencatatan Akademik v0.3.0",
				Body:        "Changelog v0.3.0",
				PublishedAt: "2026-12-24T00:00:00Z",
				HTMLURL:     "https://github.com/AzizAF-01/SISTEM-PENCATATAN/releases/tag/v0.3.0",
				Assets: []githubAsset{
					{Name: "sistem-pencatatan-v0.3.0-windows-amd64-portable.zip", Size: 12345, BrowserDownloadURL: "https://example.com/portable.zip"},
					{Name: "sistem-pencatatan-v0.3.0-windows-amd64-installer.exe", Size: 23456, BrowserDownloadURL: "https://example.com/installer.exe"},
					{Name: "SHA256SUMS.txt", Size: 120, BrowserDownloadURL: "https://example.com/SHA256SUMS.txt"},
				},
			})
		}))
		defer srv.Close()

		svc := NewService("v0.2.0")
		svc.APIBaseURL = srv.URL

		info, err := svc.CheckForUpdates(context.Background(), writableExe)
		if err != nil {
			t.Fatalf("CheckForUpdates returned error: %v", err)
		}
		if !info.UpdateAvailable {
			t.Fatalf("expected UpdateAvailable=true")
		}
		if info.InstallMode != "portable" {
			t.Fatalf("expected installMode=portable, got %q", info.InstallMode)
		}
		if info.AssetName != "sistem-pencatatan-v0.3.0-windows-amd64-portable.zip" {
			t.Fatalf("unexpected asset name: %q", info.AssetName)
		}
		if info.ChecksumURL == "" {
			t.Fatalf("expected checksumURL to be populated")
		}
	})

	t.Run("selects installer when exe is inside Program Files", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_ = json.NewEncoder(w).Encode(githubRelease{
				TagName: "v0.3.0",
				Assets: []githubAsset{
					{Name: "sistem-pencatatan-v0.3.0-windows-amd64-portable.zip", Size: 12345, BrowserDownloadURL: "https://example.com/portable.zip"},
					{Name: "sistem-pencatatan-v0.3.0-windows-amd64-installer.exe", Size: 23456, BrowserDownloadURL: "https://example.com/installer.exe"},
				},
			})
		}))
		defer srv.Close()

		svc := NewService("v0.2.0")
		svc.APIBaseURL = srv.URL

		info, err := svc.CheckForUpdates(context.Background(), `C:\Program Files\SistemPencatatan\sistem-pencatatan.exe`)
		if err != nil {
			t.Fatalf("CheckForUpdates returned error: %v", err)
		}
		if info.InstallMode != "installer" || info.AssetName != "sistem-pencatatan-v0.3.0-windows-amd64-installer.exe" {
			t.Fatalf("unexpected selection: mode=%q asset=%q", info.InstallMode, info.AssetName)
		}
	})

	t.Run("falls back to installer when portable zip missing", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_ = json.NewEncoder(w).Encode(githubRelease{
				TagName: "v0.3.0",
				Assets: []githubAsset{
					{Name: "sistem-pencatatan-v0.3.0-windows-amd64-installer.exe", Size: 23456, BrowserDownloadURL: "https://example.com/installer.exe"},
				},
			})
		}))
		defer srv.Close()

		svc := NewService("v0.2.0")
		svc.APIBaseURL = srv.URL

		info, err := svc.CheckForUpdates(context.Background(), writableExe)
		if err != nil {
			t.Fatalf("CheckForUpdates returned error: %v", err)
		}
		if info.InstallMode != "installer" {
			t.Fatalf("expected fallback installMode=installer, got %q", info.InstallMode)
		}
	})

	t.Run("up to date when current equals latest", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			_ = json.NewEncoder(w).Encode(githubRelease{
				TagName: "v0.2.0",
				Assets: []githubAsset{
					{Name: "sistem-pencatatan-v0.2.0-windows-amd64-portable.zip", BrowserDownloadURL: "https://example.com/portable.zip"},
				},
			})
		}))
		defer srv.Close()

		svc := NewService("v0.2.0")
		svc.APIBaseURL = srv.URL

		info, err := svc.CheckForUpdates(context.Background(), writableExe)
		if err != nil {
			t.Fatalf("CheckForUpdates returned error: %v", err)
		}
		if info.UpdateAvailable {
			t.Fatalf("expected UpdateAvailable=false")
		}
	})

	t.Run("returns friendly error on 404", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			http.NotFound(w, r)
		}))
		defer srv.Close()

		svc := NewService("v0.2.0")
		svc.APIBaseURL = srv.URL

		_, err := svc.CheckForUpdates(context.Background(), writableExe)
		if err == nil || !strings.Contains(err.Error(), "belum ada rilis") {
			t.Fatalf("expected friendly 404 error, got: %v", err)
		}
	})
}

func TestCreatePreUpdateBackups(t *testing.T) {
	baseDir := t.TempDir()
	dbPath := filepath.Join(baseDir, "pencatatan.db")
	customBackupDir := filepath.Join(baseDir, "cloud-backup")

	t.Run("creates primary and secondary backups", func(t *testing.T) {
		var called []string
		paths, err := CreatePreUpdateBackups(dbPath, customBackupDir, "v0.2.0", func(dest string) error {
			called = append(called, dest)
			return os.WriteFile(dest, []byte("db-backup"), 0o644)
		})
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if len(paths) != 2 || len(called) != 2 {
			t.Fatalf("expected 2 backups, got paths=%v", paths)
		}
		if !strings.Contains(paths[0], "backups") || !strings.Contains(paths[0], "pencatatan-pre-update-v0.2.0-") {
			t.Fatalf("unexpected primary backup path: %q", paths[0])
		}
		if filepath.Dir(paths[1]) != customBackupDir {
			t.Fatalf("unexpected secondary backup path: %q", paths[1])
		}
	})

	t.Run("aborts when primary backup fails", func(t *testing.T) {
		_, err := CreatePreUpdateBackups(dbPath, customBackupDir, "v0.2.0", func(dest string) error {
			return errors.New("disk full")
		})
		if err == nil {
			t.Fatalf("expected error when primary backup fails")
		}
	})

	t.Run("succeeds when optional backupDir fails", func(t *testing.T) {
		paths, err := CreatePreUpdateBackups(dbPath, customBackupDir, "v0.2.0", func(dest string) error {
			if strings.HasPrefix(dest, customBackupDir) {
				return errors.New("drive disconnected")
			}
			return os.WriteFile(dest, []byte("db-backup"), 0o644)
		})
		if err != nil {
			t.Fatalf("expected update backup to succeed with primary only, got err: %v", err)
		}
		if len(paths) != 1 {
			t.Fatalf("expected 1 backup path, got %v", paths)
		}
	})
}

func makeTestZip(t *testing.T, fileName string, content []byte) []byte {
	t.Helper()
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	fw, err := zw.Create(fileName)
	if err != nil {
		t.Fatalf("zip create failed: %v", err)
	}
	if _, err := fw.Write(content); err != nil {
		t.Fatalf("zip write failed: %v", err)
	}
	if err := zw.Close(); err != nil {
		t.Fatalf("zip close failed: %v", err)
	}
	return buf.Bytes()
}

func TestDownloadAndVerifyAndExtract(t *testing.T) {
	expectedExe := []byte("fake-new-exe-binary-content")
	zipBytes := makeTestZip(t, "sistem-pencatatan.exe", expectedExe)
	sum := sha256.Sum256(zipBytes)
	validHash := hex.EncodeToString(sum[:])
	assetName := "sistem-pencatatan-v0.3.0-windows-amd64-portable.zip"

	t.Run("valid checksum downloads and extracts exe", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			switch r.URL.Path {
			case "/asset.zip":
				_, _ = w.Write(zipBytes)
			case "/SHA256SUMS.txt":
				_, _ = fmt.Fprintf(w, "%s  %s\n", validHash, assetName)
			default:
				http.NotFound(w, r)
			}
		}))
		defer srv.Close()

		svc := NewService("v0.2.0")
		svc.APIBaseURL = srv.URL

		destDir := t.TempDir()
		zipPath, err := svc.DownloadAndVerify(context.Background(), srv.URL+"/asset.zip", srv.URL+"/SHA256SUMS.txt", assetName, destDir, nil)
		if err != nil {
			t.Fatalf("DownloadAndVerify failed: %v", err)
		}

		exeOut := filepath.Join(destDir, "extracted.exe")
		if err := ExtractExecutableFromZip(zipPath, exeOut); err != nil {
			t.Fatalf("ExtractExecutableFromZip failed: %v", err)
		}
		got, err := os.ReadFile(exeOut)
		if err != nil {
			t.Fatalf("failed reading extracted exe: %v", err)
		}
		if !bytes.Equal(got, expectedExe) {
			t.Fatalf("extracted exe content mismatch")
		}
	})

	t.Run("mismatched checksum fails and removes downloaded file", func(t *testing.T) {
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			switch r.URL.Path {
			case "/asset.zip":
				_, _ = w.Write(zipBytes)
			case "/SHA256SUMS.txt":
				_, _ = fmt.Fprintf(w, "%s  %s\n", strings.Repeat("0", 64), assetName)
			default:
				http.NotFound(w, r)
			}
		}))
		defer srv.Close()

		svc := NewService("v0.2.0")
		svc.APIBaseURL = srv.URL

		destDir := t.TempDir()
		_, err := svc.DownloadAndVerify(context.Background(), srv.URL+"/asset.zip", srv.URL+"/SHA256SUMS.txt", assetName, destDir, nil)
		if err == nil || !strings.Contains(err.Error(), "SHA-256") {
			t.Fatalf("expected SHA-256 mismatch error, got: %v", err)
		}
		if _, statErr := os.Stat(filepath.Join(destDir, assetName)); !os.IsNotExist(statErr) {
			t.Fatalf("expected mismatched file to be removed")
		}
	})
}
