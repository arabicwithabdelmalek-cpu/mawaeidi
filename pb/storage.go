package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"log"
	"mime"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"
	"github.com/pocketbase/pocketbase/tools/filesystem"
)

// storageBuckets mirrors the private Supabase Storage buckets the browser code
// already references. Everything is still owner-scoped: a path must start with
// the caller's user id, exactly like the old per-bucket RLS policies.
var storageBuckets = map[string]bool{
	"mawaeidi-student-photos": true,
	"mawaeidi-avatars":        true,
}

const storageCollection = "mawaeidi_storage_files"

func validStoragePath(bucket, rawPath, userID string) (string, error) {
	if !storageBuckets[bucket] {
		return "", errors.New("invalid_bucket")
	}
	cleanPath := strings.TrimSpace(rawPath)
	cleanPath = strings.TrimPrefix(cleanPath, "/")
	if cleanPath == "" || len(cleanPath) > 512 {
		return "", errors.New("invalid_path")
	}
	if strings.Contains(cleanPath, "..") || strings.Contains(cleanPath, "\\") || strings.Contains(cleanPath, "//") {
		return "", errors.New("invalid_path")
	}
	if !strings.HasPrefix(cleanPath, userID+"/") {
		return "", errors.New("invalid_path")
	}
	if path.Clean(cleanPath) != cleanPath {
		return "", errors.New("invalid_path")
	}
	return cleanPath, nil
}

func findStorageRecord(app core.App, bucket, filePath string) *core.Record {
	rec, err := app.FindFirstRecordByFilter(
		storageCollection,
		"bucket = {:bucket} && path = {:path}",
		dbx.Params{"bucket": bucket, "path": filePath},
	)
	if err != nil {
		return nil
	}
	return rec
}

// handleStorageUpload accepts a multipart body with a "file" part plus "path"
// and "upsert" form fields, mirroring supabase.storage.upload().
func handleStorageUpload(e *core.RequestEvent) error {
	user, err := currentUser(e)
	if err != nil {
		return jsonError(e, http.StatusUnauthorized, "authentication_required", nil)
	}
	bucket := strings.TrimSpace(e.Request.PathValue("bucket"))

	if err := e.Request.ParseMultipartForm(12 << 20); err != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_upload", nil)
	}
	filePath, perr := validStoragePath(bucket, e.Request.FormValue("path"), user.Id)
	if perr != nil {
		return jsonError(e, http.StatusBadRequest, perr.Error(), nil)
	}
	upsert := strings.EqualFold(e.Request.FormValue("upsert"), "true") || e.Request.FormValue("upsert") == "1"

	rawFile, header, headerErr := e.Request.FormFile("file")
	if headerErr != nil {
		return jsonError(e, http.StatusBadRequest, "file_required", nil)
	}
	defer rawFile.Close()

	file, ferr := filesystem.NewFileFromMultipart(header)
	if ferr != nil {
		return jsonError(e, http.StatusBadRequest, "invalid_file", nil)
	}

	existing := findStorageRecord(e.App, bucket, filePath)
	if existing != nil {
		if existing.GetString("user_id") != user.Id {
			return jsonError(e, http.StatusForbidden, "not_owner", nil)
		}
		if !upsert {
			return jsonError(e, http.StatusConflict, "already_exists", nil)
		}
		existing.Set("file", file)
		existing.Set("updated_at", nowISO())
		if err := e.App.Save(existing); err != nil {
			return jsonError(e, http.StatusBadRequest, "upload_failed", err)
		}
		return e.JSON(http.StatusOK, map[string]any{
			"path": filePath,
			"id":   existing.Id,
		})
	}

	col, colErr := e.App.FindCollectionByNameOrId(storageCollection)
	if colErr != nil {
		return jsonError(e, http.StatusInternalServerError, "internal_error", nil)
	}
	rec := core.NewRecord(col)
	rec.Set("user_id", user.Id)
	rec.Set("bucket", bucket)
	rec.Set("path", filePath)
	rec.Set("file", file)
	rec.Set("updated_at", nowISO())
	if err := e.App.Save(rec); err != nil {
		return jsonError(e, http.StatusBadRequest, "upload_failed", err)
	}
	return e.JSON(http.StatusOK, map[string]any{"path": filePath, "id": rec.Id})
}

// handleStorageDelete removes one or more objects ("paths") for the caller.
func handleStorageDelete(e *core.RequestEvent) error {
	user, err := currentUser(e)
	if err != nil {
		return jsonError(e, http.StatusUnauthorized, "authentication_required", nil)
	}
	bucket := strings.TrimSpace(e.Request.PathValue("bucket"))

	var body struct {
		Paths []string `json:"paths"`
		Path  string   `json:"path"`
	}
	_ = e.BindBody(&body)
	paths := body.Paths
	if len(paths) == 0 && body.Path != "" {
		paths = []string{body.Path}
	}
	if len(paths) == 0 {
		return jsonError(e, http.StatusBadRequest, "paths_required", nil)
	}

	removed := 0
	for _, raw := range paths {
		cleanPath, perr := validStoragePath(bucket, raw, user.Id)
		if perr != nil {
			continue
		}
		rec := findStorageRecord(e.App, bucket, cleanPath)
		if rec == nil || rec.GetString("user_id") != user.Id {
			continue
		}
		if err := e.App.Delete(rec); err != nil {
			return jsonError(e, http.StatusBadRequest, "remove_failed", err)
		}
		removed++
	}
	return e.JSON(http.StatusOK, map[string]any{"removed": removed})
}

// handleStorageSign returns short-lived direct file URLs. PocketBase only mints
// file tokens for auth collections, so Mawaeidi signs its own HMAC token that
// handleStorageFile verifies before streaming the stored object.
func handleStorageSign(e *core.RequestEvent) error {
	user, err := currentUser(e)
	if err != nil {
		return jsonError(e, http.StatusUnauthorized, "authentication_required", nil)
	}
	return signStoragePaths(e, strings.TrimSpace(e.Request.PathValue("bucket")), user.Id)
}

// signStoragePaths signs the requested files of one owner (the caller, or the
// account the administrator is viewing read-only).
func signStoragePaths(e *core.RequestEvent, bucket, ownerID string) error {
	var body struct {
		Paths   []string `json:"paths"`
		Path    string   `json:"path"`
		Expires int      `json:"expires"`
	}
	_ = e.BindBody(&body)
	paths := body.Paths
	if len(paths) == 0 && body.Path != "" {
		paths = []string{body.Path}
	}
	if len(paths) == 0 {
		return jsonError(e, http.StatusBadRequest, "paths_required", nil)
	}
	ttl := time.Hour
	if body.Expires > 0 {
		if body.Expires < 60 {
			body.Expires = 60
		}
		if body.Expires > 86400 {
			body.Expires = 86400
		}
		ttl = time.Duration(body.Expires) * time.Second
	}

	type entry struct {
		Path      string `json:"path"`
		SignedURL string `json:"signedUrl,omitempty"`
		Error     string `json:"error,omitempty"`
	}
	out := make([]entry, 0, len(paths))
	for _, raw := range paths {
		item := entry{Path: raw}
		cleanPath, perr := validStoragePath(bucket, raw, ownerID)
		if perr != nil {
			item.Error = "invalid_path"
			out = append(out, item)
			continue
		}
		rec := findStorageRecord(e.App, bucket, cleanPath)
		if rec == nil {
			item.Error = "not_found"
			out = append(out, item)
			continue
		}
		if rec.GetString("user_id") != ownerID {
			item.Error = "not_owner"
			out = append(out, item)
			continue
		}
		signed := signStorageURL(e.App, rec, ttl)
		if signed == "" {
			item.Error = "sign_failed"
			out = append(out, item)
			continue
		}
		item.SignedURL = signed
		out = append(out, item)
	}
	return e.JSON(http.StatusOK, map[string]any{"urls": out})
}

// signStorageURL builds a stable, expiring URL for a stored file.
func signStorageURL(app core.App, rec *core.Record, ttl time.Duration) string {
	if rec == nil || rec.Id == "" {
		return ""
	}
	key, err := vaultKey(app)
	if err != nil {
		return ""
	}
	name := rec.GetString("file")
	if name == "" {
		return ""
	}
	expires := time.Now().Add(ttl).Unix()
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(rec.Id + "|" + name + "|" + strconv.FormatInt(expires, 10)))
	signature := hex.EncodeToString(mac.Sum(nil))
	return "/api/mawaeidi/files/" + rec.Id + "?exp=" + strconv.FormatInt(expires, 10) + "&sig=" + signature
}

func verifyStorageSignature(app core.App, rec *core.Record, expires string, signature string) bool {
	if rec == nil {
		return false
	}
	exp, err := strconv.ParseInt(expires, 10, 64)
	if err != nil || time.Now().Unix() > exp {
		return false
	}
	key, kerr := vaultKey(app)
	if kerr != nil {
		return false
	}
	mac := hmac.New(sha256.New, key)
	mac.Write([]byte(rec.Id + "|" + rec.GetString("file") + "|" + strconv.FormatInt(exp, 10)))
	expected := hex.EncodeToString(mac.Sum(nil))
	return hmac.Equal([]byte(expected), []byte(strings.ToLower(strings.TrimSpace(signature))))
}

// handleStorageFile streams a signed object without exposing permanent URLs.
func handleStorageFile(e *core.RequestEvent) error {
	id := strings.TrimSpace(e.Request.PathValue("id"))
	rec, err := e.App.FindRecordById(storageCollection, id)
	if err != nil || rec == nil {
		log.Printf("storage file: record %q not found: %v", id, err)
		return e.NotFoundError("", nil)
	}
	query := e.Request.URL.Query()
	if !verifyStorageSignature(e.App, rec, query.Get("exp"), query.Get("sig")) {
		log.Printf("storage file: bad signature for %q exp=%q sig=%q", id, query.Get("exp"), query.Get("sig"))
		return e.NotFoundError("", nil)
	}
	filePath := storageFilePath(e.App, rec)
	if filePath == "" {
		log.Printf("storage file: empty path for %q", id)
		return e.NotFoundError("", nil)
	}
	data, readErr := os.ReadFile(filePath)
	if readErr != nil {
		log.Printf("storage file: read %q failed: %v", filePath, readErr)
		return e.NotFoundError("", nil)
	}
	contentType := mime.TypeByExtension(filepath.Ext(filePath))
	if contentType == "" {
		contentType = http.DetectContentType(data)
	}
	e.Response.Header().Set("Cache-Control", "private, max-age=600")
	e.Response.Header().Set("X-Content-Type-Options", "nosniff")
	return e.Blob(http.StatusOK, contentType, data)
}

// ---------------------------------------------------------------------------
// Avatar listing helper (used by the admin account console)
// ---------------------------------------------------------------------------

// avatarURL returns a signed avatar URL for the given user id, or "" when the
// account has no picture.
func avatarURL(app core.App, userID string) string {
	rec := findStorageRecord(app, "mawaeidi-avatars", userID+"/avatar.jpg")
	if rec == nil {
		return ""
	}
	return signStorageURL(app, rec, time.Hour)
}

// deleteUserStorage removes every object a user owns across all buckets.
func deleteUserStorage(app core.App, userID string) int {
	recs, err := app.FindAllRecords(storageCollection, dbx.NewExp("user_id = {:uid}", dbx.Params{"uid": userID}))
	if err != nil {
		return 0
	}
	removed := 0
	for _, rec := range recs {
		if err := app.Delete(rec); err == nil {
			removed++
		}
	}
	return removed
}

// storageFilePath resolves the on-disk location of a stored object. Kept for
// operational tooling and future migration imports.
func storageFilePath(app core.App, rec *core.Record) string {
	name := rec.GetString("file")
	if name == "" {
		return ""
	}
	if strings.Contains(name, "/") || strings.Contains(name, "..") {
		return ""
	}
	// PocketBase stores record files under <dataDir>/storage/<collectionId>/<recordId>/.
	return path.Join(app.DataDir(), "storage", rec.BaseFilesPath(), name)
}
