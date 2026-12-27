package updater

import (
	"archive/zip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"

	"sistem-pencatatan/internal/models"
)

const (
	DefaultOwner      = "AzizAF-01"
	DefaultRepo       = "SISTEM-PENCATATAN"
	DefaultAPIBaseURL = "https://api.github.com"

	userAgent    = "SistemPencatatanAkademik-Updater"
	githubAccept = "application/vnd.github+json"
)

type Service struct {
	Owner          string
	Repo           string
	CurrentVersion string
	APIBaseURL     string
	MetadataClient *http.Client
	DownloadClient *http.Client
}

func NewService(currentVersion string) *Service {
	return &Service{
		Owner:          DefaultOwner,
		Repo:           DefaultRepo,
		CurrentVersion: currentVersion,
		APIBaseURL:     DefaultAPIBaseURL,
		MetadataClient: &http.Client{Timeout: 15 * time.Second},
		DownloadClient: &http.Client{Timeout: 5 * time.Minute},
	}
}

type githubRelease struct {
	TagName     string        `json:"tag_name"`
	Name        string        `json:"name"`
	Body        string        `json:"body"`
	PublishedAt string        `json:"published_at"`
	HTMLURL     string        `json:"html_url"`
	Assets      []githubAsset `json:"assets"`
}

type githubAsset struct {
	Name               string `json:"name"`
	Size               int64  `json:"size"`
	BrowserDownloadURL string `json:"browser_download_url"`
}

type semver struct {
	major int
	minor int
	patch int
	pre   string
}

var semverPattern = regexp.MustCompile(`^[vV]?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$`)

func parseSemver(v string) (semver, bool) {
	v = strings.TrimSpace(v)
	m := semverPattern.FindStringSubmatch(v)
	if m == nil {
		return semver{}, false
	}
	maj, err1 := strconv.Atoi(m[1])
	min, err2 := strconv.Atoi(m[2])
	pat, err3 := strconv.Atoi(m[3])
	if err1 != nil || err2 != nil || err3 != nil {
		return semver{}, false
	}
	return semver{major: maj, minor: min, patch: pat, pre: m[4]}, true
}

// IsNewerVersion returns true when latest is strictly newer than current.
func IsNewerVersion(current, latest string) bool {
	lat, ok := parseSemver(latest)
	if !ok {
		return false
	}
	curTrim := strings.TrimSpace(current)
	if curTrim == "" || strings.EqualFold(curTrim, "dev") {
		return true
	}
	cur, ok := parseSemver(curTrim)
	if !ok {
		return true
	}
	if lat.major != cur.major {
		return lat.major > cur.major
	}
	if lat.minor != cur.minor {
		return lat.minor > cur.minor
	}
	if lat.patch != cur.patch {
		return lat.patch > cur.patch
	}
	if cur.pre != "" && lat.pre == "" {
		return true
	}
	if cur.pre == "" && lat.pre != "" {
		return false
	}
	return lat.pre > cur.pre
}

// DetectInstallMode inspects exePath and directory writability to classify portable vs installer mode.
func DetectInstallMode(exePath string) string {
	lower := strings.ToLower(strings.ReplaceAll(exePath, "/", `\`))
	if strings.Contains(lower, `\program files\`) || strings.Contains(lower, `\program files (x86)\`) {
		return "installer"
	}
	if strings.TrimSpace(exePath) == "" {
		return "portable"
	}
	dir := filepath.Dir(exePath)
	f, err := os.CreateTemp(dir, ".update-probe-*")
	if err != nil {
		return "installer"
	}
	name := f.Name()
	_ = f.Close()
	_ = os.Remove(name)
	return "portable"
}

func (s *Service) metadataClient() *http.Client {
	if s.MetadataClient != nil {
		return s.MetadataClient
	}
	return &http.Client{Timeout: 15 * time.Second}
}

func (s *Service) downloadClient() *http.Client {
	if s.DownloadClient != nil {
		return s.DownloadClient
	}
	return &http.Client{Timeout: 5 * time.Minute}
}

func (s *Service) apiBaseURL() string {
	if strings.TrimSpace(s.APIBaseURL) != "" {
		return strings.TrimRight(s.APIBaseURL, "/")
	}
	return DefaultAPIBaseURL
}

func (s *Service) validateURL(raw string) error {
	raw = strings.TrimSpace(raw)
	if strings.HasPrefix(raw, "https://") {
		return nil
	}
	base := s.apiBaseURL()
	if strings.HasPrefix(raw, "http://") &&
		(strings.HasPrefix(base, "http://127.0.0.1") || strings.HasPrefix(base, "http://localhost")) {
		return nil
	}
	return fmt.Errorf("URL pembaruan tidak valid atau tidak menggunakan HTTPS: %s", raw)
}

func selectAssets(assets []githubAsset, installMode string) (selected githubAsset, resolvedMode string, checksumURL string) {
	resolvedMode = installMode
	var installerAsset, portableAsset githubAsset
	var hasInstaller, hasPortable bool

	for _, a := range assets {
		lower := strings.ToLower(a.Name)
		if lower == "sha256sums.txt" {
			checksumURL = a.BrowserDownloadURL
			continue
		}
		if strings.HasSuffix(lower, "-windows-amd64-installer.exe") {
			installerAsset = a
			hasInstaller = true
			continue
		}
		if !hasInstaller && strings.HasSuffix(lower, "installer.exe") {
			installerAsset = a
			hasInstaller = true
			continue
		}
		if strings.HasSuffix(lower, "-windows-amd64-portable.zip") {
			portableAsset = a
			hasPortable = true
			continue
		}
		if !hasPortable && strings.HasSuffix(lower, ".zip") {
			portableAsset = a
			hasPortable = true
			continue
		}
	}

	if installMode == "installer" {
		if hasInstaller {
			return installerAsset, "installer", checksumURL
		}
		if hasPortable {
			return portableAsset, "installer", checksumURL
		}
		return githubAsset{}, "installer", checksumURL
	}

	if hasPortable {
		return portableAsset, "portable", checksumURL
	}
	if hasInstaller {
		return installerAsset, "installer", checksumURL
	}
	return githubAsset{}, "portable", checksumURL
}

// CheckForUpdates queries GitHub Releases API for the latest release and matches an appropriate asset.
func (s *Service) CheckForUpdates(ctx context.Context, exePath string) (models.AppUpdateInfo, error) {
	url := fmt.Sprintf("%s/repos/%s/%s/releases/latest", s.apiBaseURL(), s.Owner, s.Repo)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return models.AppUpdateInfo{}, fmt.Errorf("gagal menyiapkan permintaan cek pembaruan: %w", err)
	}
	req.Header.Set("Accept", githubAccept)
	req.Header.Set("User-Agent", userAgent)

	resp, err := s.metadataClient().Do(req)
	if err != nil {
		return models.AppUpdateInfo{}, fmt.Errorf("gagal terhubung ke GitHub Releases (periksa koneksi internet): %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode == http.StatusNotFound {
		return models.AppUpdateInfo{}, fmt.Errorf("belum ada rilis publik yang tersedia di GitHub")
	}
	if resp.StatusCode == http.StatusForbidden || resp.StatusCode == http.StatusTooManyRequests {
		return models.AppUpdateInfo{}, fmt.Errorf("batas permintaan GitHub API tercapai (rate limit), silakan coba lagi beberapa saat")
	}
	if resp.StatusCode != http.StatusOK {
		return models.AppUpdateInfo{}, fmt.Errorf("server GitHub mengembalikan status HTTP %d saat memeriksa pembaruan", resp.StatusCode)
	}

	var release githubRelease
	if err := json.NewDecoder(resp.Body).Decode(&release); err != nil {
		return models.AppUpdateInfo{}, fmt.Errorf("gagal membaca informasi rilis dari GitHub: %w", err)
	}

	installMode := DetectInstallMode(exePath)
	asset, resolvedMode, checksumURL := selectAssets(release.Assets, installMode)
	available := IsNewerVersion(s.CurrentVersion, release.TagName) && strings.TrimSpace(asset.BrowserDownloadURL) != ""

	return models.AppUpdateInfo{
		CurrentVersion:  s.CurrentVersion,
		LatestVersion:   release.TagName,
		UpdateAvailable: available,
		ReleaseName:     release.Name,
		ReleaseNotes:    release.Body,
		PublishedAt:     release.PublishedAt,
		ReleaseURL:      release.HTMLURL,
		InstallMode:     resolvedMode,
		AssetName:       asset.Name,
		AssetSize:       asset.Size,
		DownloadURL:     asset.BrowserDownloadURL,
		ChecksumURL:     checksumURL,
	}, nil
}

// ParseSHA256Sums parses a SHA256SUMS.txt payload into filename -> lowercase hex hash.
func ParseSHA256Sums(content string) map[string]string {
	content = strings.TrimPrefix(content, "\xef\xbb\xbf")
	result := make(map[string]string)
	lines := strings.Split(content, "\n")
	for _, line := range lines {
		line = strings.TrimSpace(strings.TrimSuffix(line, "\r"))
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) < 2 {
			continue
		}
		hash := strings.ToLower(fields[0])
		if len(hash) != 64 {
			continue
		}
		name := strings.TrimPrefix(fields[1], "*")
		name = filepath.Base(name)
		result[name] = hash
	}
	return result
}

var unsafeFilenameChars = regexp.MustCompile(`[^a-zA-Z0-9._-]+`)

// CreatePreUpdateBackups creates a mandatory local backup next to the DB and a best-effort copy in backupDir.
func CreatePreUpdateBackups(dbPath, backupDir, currentVersion string, backupFn func(destPath string) error) ([]string, error) {
	if strings.TrimSpace(dbPath) == "" || dbPath == ":memory:" {
		return nil, fmt.Errorf("backup pra-update tidak tersedia untuk database in-memory")
	}
	if backupFn == nil {
		return nil, fmt.Errorf("fungsi backup database tidak tersedia")
	}

	sanitizedVer := strings.TrimSpace(currentVersion)
	if sanitizedVer == "" {
		sanitizedVer = "unknown"
	}
	sanitizedVer = unsafeFilenameChars.ReplaceAllString(sanitizedVer, "-")
	filename := fmt.Sprintf("pencatatan-pre-update-%s-%s.db", sanitizedVer, time.Now().Format("20060102-150405"))

	primaryDir := filepath.Join(filepath.Dir(dbPath), "backups")
	if err := os.MkdirAll(primaryDir, 0o755); err != nil {
		return nil, fmt.Errorf("gagal membuat folder backup pra-update: %w", err)
	}
	primaryPath := filepath.Join(primaryDir, filename)
	if err := backupFn(primaryPath); err != nil {
		return nil, fmt.Errorf("backup database pra-update gagal (pembaruan dibatalkan): %w", err)
	}
	backups := []string{primaryPath}

	trimmedBackupDir := strings.TrimSpace(backupDir)
	if trimmedBackupDir != "" && filepath.Clean(trimmedBackupDir) != filepath.Clean(primaryDir) {
		if err := os.MkdirAll(trimmedBackupDir, 0o755); err == nil {
			secondaryPath := filepath.Join(trimmedBackupDir, filename)
			if err := backupFn(secondaryPath); err == nil {
				backups = append(backups, secondaryPath)
			}
		}
	}

	return backups, nil
}

func emitProgress(fn func(models.AppUpdateProgress), stage, message string, percent int) {
	if fn != nil {
		fn(models.AppUpdateProgress{
			Stage:   stage,
			Message: message,
			Percent: percent,
		})
	}
}

// DownloadAndVerify downloads the release asset and verifies its SHA-256 checksum when checksumURL is provided.
func (s *Service) DownloadAndVerify(
	ctx context.Context,
	downloadURL, checksumURL, assetName, destDir string,
	onProgress func(models.AppUpdateProgress),
) (string, error) {
	if err := s.validateURL(downloadURL); err != nil {
		return "", err
	}
	if checksumURL != "" {
		if err := s.validateURL(checksumURL); err != nil {
			return "", err
		}
	}

	safeName := filepath.Base(strings.TrimSpace(assetName))
	if safeName == "" || safeName == "." || safeName == string(filepath.Separator) {
		return "", fmt.Errorf("nama file pembaruan tidak valid")
	}
	destPath := filepath.Join(destDir, safeName)

	emitProgress(onProgress, "download", fmt.Sprintf("Mengunduh %s...", safeName), 15)

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, downloadURL, nil)
	if err != nil {
		return "", fmt.Errorf("gagal menyiapkan unduhan pembaruan: %w", err)
	}
	req.Header.Set("User-Agent", userAgent)

	resp, err := s.downloadClient().Do(req)
	if err != nil {
		return "", fmt.Errorf("gagal mengunduh file pembaruan: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("gagal mengunduh file pembaruan (HTTP %d)", resp.StatusCode)
	}

	out, err := os.Create(destPath)
	if err != nil {
		return "", fmt.Errorf("gagal menyimpan file unduhan sementara: %w", err)
	}

	hasher := sha256.New()
	writer := io.MultiWriter(out, hasher)
	total := resp.ContentLength
	var downloaded int64
	lastPercent := 15
	lastEmit := time.Now()
	buf := make([]byte, 32*1024)

	for {
		n, readErr := resp.Body.Read(buf)
		if n > 0 {
			if _, writeErr := writer.Write(buf[:n]); writeErr != nil {
				_ = out.Close()
				_ = os.Remove(destPath)
				return "", fmt.Errorf("gagal menulis file unduhan: %w", writeErr)
			}
			downloaded += int64(n)
			if total > 0 {
				pct := 15 + int((downloaded*60)/total)
				if pct > 75 {
					pct = 75
				}
				if pct >= lastPercent+3 || time.Since(lastEmit) > 250*time.Millisecond {
					lastPercent = pct
					lastEmit = time.Now()
					emitProgress(onProgress, "download", fmt.Sprintf("Mengunduh %s (%d%%)...", safeName, pct), pct)
				}
			}
		}
		if readErr == io.EOF {
			break
		}
		if readErr != nil {
			_ = out.Close()
			_ = os.Remove(destPath)
			return "", fmt.Errorf("unduhan file pembaruan terputus: %w", readErr)
		}
	}

	if err := out.Close(); err != nil {
		_ = os.Remove(destPath)
		return "", fmt.Errorf("gagal menutup file unduhan: %w", err)
	}

	actualHash := hex.EncodeToString(hasher.Sum(nil))

	if checksumURL != "" {
		emitProgress(onProgress, "verify", "Memverifikasi integritas file (SHA-256)...", 80)
		sumsReq, err := http.NewRequestWithContext(ctx, http.MethodGet, checksumURL, nil)
		if err != nil {
			_ = os.Remove(destPath)
			return "", fmt.Errorf("gagal menyiapkan verifikasi checksum: %w", err)
		}
		sumsReq.Header.Set("User-Agent", userAgent)

		sumsResp, err := s.metadataClient().Do(sumsReq)
		if err != nil {
			_ = os.Remove(destPath)
			return "", fmt.Errorf("gagal mengunduh file SHA256SUMS.txt: %w", err)
		}
		defer sumsResp.Body.Close()

		if sumsResp.StatusCode != http.StatusOK {
			_ = os.Remove(destPath)
			return "", fmt.Errorf("gagal membaca SHA256SUMS.txt (HTTP %d)", sumsResp.StatusCode)
		}
		sumsBody, err := io.ReadAll(io.LimitReader(sumsResp.Body, 1<<20))
		if err != nil {
			_ = os.Remove(destPath)
			return "", fmt.Errorf("gagal membaca isi SHA256SUMS.txt: %w", err)
		}

		sums := ParseSHA256Sums(string(sumsBody))
		expectedHash, found := sums[safeName]
		if !found {
			_ = os.Remove(destPath)
			return "", fmt.Errorf("checksum SHA-256 untuk %s tidak ditemukan di SHA256SUMS.txt", safeName)
		}
		if !strings.EqualFold(expectedHash, actualHash) {
			_ = os.Remove(destPath)
			return "", fmt.Errorf("verifikasi SHA-256 gagal untuk %s (file rusak atau tidak cocok)", safeName)
		}
	}

	return destPath, nil
}

// ExtractExecutableFromZip extracts sistem-pencatatan.exe (or the first .exe entry) from zipPath to destExePath.
func ExtractExecutableFromZip(zipPath, destExePath string) error {
	zr, err := zip.OpenReader(zipPath)
	if err != nil {
		return fmt.Errorf("gagal membuka arsip ZIP pembaruan: %w", err)
	}
	defer zr.Close()

	var target *zip.File
	for _, f := range zr.File {
		if f.FileInfo().IsDir() {
			continue
		}
		base := strings.ToLower(filepath.Base(f.Name))
		if base == "sistem-pencatatan.exe" {
			target = f
			break
		}
		if target == nil && strings.HasSuffix(base, ".exe") {
			target = f
		}
	}
	if target == nil {
		return fmt.Errorf("file executable (.exe) tidak ditemukan di dalam arsip ZIP pembaruan")
	}

	rc, err := target.Open()
	if err != nil {
		return fmt.Errorf("gagal membaca file %s dari arsip ZIP: %w", target.Name, err)
	}
	defer rc.Close()

	out, err := os.Create(destExePath)
	if err != nil {
		return fmt.Errorf("gagal membuat file executable sementara: %w", err)
	}

	written, err := io.Copy(out, rc)
	if err != nil {
		_ = out.Close()
		_ = os.Remove(destExePath)
		return fmt.Errorf("gagal mengekstrak file executable baru: %w", err)
	}
	if err := out.Close(); err != nil {
		_ = os.Remove(destExePath)
		return fmt.Errorf("gagal menutup file executable baru: %w", err)
	}
	if written == 0 {
		_ = os.Remove(destExePath)
		return fmt.Errorf("file executable hasil ekstrak kosong/rusak")
	}

	return nil
}

// BuildPortableUpdaterScript returns the PowerShell helper script that waits for the running app to exit,
// deletes/replaces the old exe, starts the new exe, and cleans up the temp directory.
func BuildPortableUpdaterScript() string {
	return `param(
    [int]$TargetPid,
    [string]$OldExe,
    [string]$NewExe,
    [string]$TempDir
)

$ErrorActionPreference = 'Stop'

# Wait up to 30 seconds for the running app process to exit cleanly.
for ($i = 0; $i -lt 60; $i++) {
    $proc = Get-Process -Id $TargetPid -ErrorAction SilentlyContinue
    if ($null -eq $proc) {
        break
    }
    Start-Sleep -Milliseconds 500
}

$backupExe = "$OldExe.old"
$replaced = $false
$lastError = ""

for ($attempt = 0; $attempt -lt 20; $attempt++) {
    try {
        if (Test-Path -LiteralPath $backupExe) {
            Remove-Item -LiteralPath $backupExe -Force -ErrorAction SilentlyContinue
        }
        if (Test-Path -LiteralPath $OldExe) {
            Move-Item -LiteralPath $OldExe -Destination $backupExe -Force
        }
        try {
            Copy-Item -LiteralPath $NewExe -Destination $OldExe -Force
        } catch {
            if (Test-Path -LiteralPath $backupExe) {
                Move-Item -LiteralPath $backupExe -Destination $OldExe -Force -ErrorAction SilentlyContinue
            }
            throw
        }
        if (Test-Path -LiteralPath $backupExe) {
            Remove-Item -LiteralPath $backupExe -Force -ErrorAction SilentlyContinue
        }
        $replaced = $true
        break
    } catch {
        $lastError = $_.Exception.Message
        Start-Sleep -Milliseconds 500
    }
}

if ($replaced) {
    if (Test-Path -LiteralPath $OldExe) {
        Start-Process -FilePath $OldExe -WorkingDirectory (Split-Path -Parent $OldExe)
    }
    if (Test-Path -LiteralPath $TempDir) {
        Remove-Item -LiteralPath $TempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
} elseif (Test-Path -LiteralPath $TempDir) {
    $msg = if ([string]::IsNullOrWhiteSpace($lastError)) {
        "Gagal mengganti file aplikasi setelah 20 percobaan."
    } else {
        $lastError
    }
    Set-Content -LiteralPath (Join-Path $TempDir 'update-error.log') -Value $msg -Encoding UTF8 -ErrorAction SilentlyContinue
}
`
}

// BuildInstallerUpdaterScript returns the PowerShell helper script that waits for the running app to exit,
// runs the downloaded installer exe, and cleans up the temp directory.
func BuildInstallerUpdaterScript() string {
	return `param(
    [int]$TargetPid,
    [string]$InstallerExe,
    [string]$TempDir
)

$ErrorActionPreference = 'Stop'

for ($i = 0; $i -lt 60; $i++) {
    $proc = Get-Process -Id $TargetPid -ErrorAction SilentlyContinue
    if ($null -eq $proc) {
        break
    }
    Start-Sleep -Milliseconds 500
}

if (Test-Path -LiteralPath $InstallerExe) {
    Start-Process -FilePath $InstallerExe -Wait
}

if (Test-Path -LiteralPath $TempDir) {
    Remove-Item -LiteralPath $TempDir -Recurse -Force -ErrorAction SilentlyContinue
}
`
}

// PrepareAndLaunchUpdate downloads, verifies, extracts (if portable zip), and spawns the detached updater script.
func (s *Service) PrepareAndLaunchUpdate(
	ctx context.Context,
	info models.AppUpdateInfo,
	exePath string,
	targetPID int,
	onProgress func(models.AppUpdateProgress),
) error {
	lowerAsset := strings.ToLower(info.AssetName)
	if info.InstallMode == "installer" && strings.HasSuffix(lowerAsset, ".zip") {
		return fmt.Errorf("folder aplikasi tidak dapat ditimpa langsung (Program Files) dan rilis ini belum menyediakan installer (.exe). Silakan unduh manual dari: %s", info.ReleaseURL)
	}

	tempDir, err := os.MkdirTemp("", "sistem-pencatatan-update-*")
	if err != nil {
		return fmt.Errorf("gagal membuat folder sementara untuk pembaruan: %w", err)
	}
	launched := false
	defer func() {
		if !launched {
			_ = os.RemoveAll(tempDir)
		}
	}()

	downloadedPath, err := s.DownloadAndVerify(ctx, info.DownloadURL, info.ChecksumURL, info.AssetName, tempDir, onProgress)
	if err != nil {
		return err
	}

	if info.InstallMode == "portable" && strings.HasSuffix(lowerAsset, ".zip") {
		emitProgress(onProgress, "extract", "Mengekstrak aplikasi versi baru...", 88)
		newExePath := filepath.Join(tempDir, "new-app.exe")
		if err := ExtractExecutableFromZip(downloadedPath, newExePath); err != nil {
			return err
		}

		scriptPath := filepath.Join(tempDir, "apply-update.ps1")
		if err := os.WriteFile(scriptPath, []byte(BuildPortableUpdaterScript()), 0o600); err != nil {
			return fmt.Errorf("gagal menyiapkan skrip pembaruan: %w", err)
		}

		emitProgress(onProgress, "apply", "Menutup aplikasi lama, memasang versi baru, dan membuka ulang...", 96)
		if err := launchPortableUpdater(scriptPath, targetPID, exePath, newExePath, tempDir); err != nil {
			return fmt.Errorf("gagal menjalankan skrip pembaruan: %w", err)
		}
		launched = true
		return nil
	}

	scriptPath := filepath.Join(tempDir, "run-installer.ps1")
	if err := os.WriteFile(scriptPath, []byte(BuildInstallerUpdaterScript()), 0o600); err != nil {
		return fmt.Errorf("gagal menyiapkan skrip installer: %w", err)
	}

	emitProgress(onProgress, "apply", "Menutup aplikasi lama dan menjalankan installer versi baru...", 96)
	if err := launchInstallerUpdater(scriptPath, targetPID, downloadedPath, tempDir); err != nil {
		return fmt.Errorf("gagal menjalankan installer pembaruan: %w", err)
	}
	launched = true
	return nil
}
