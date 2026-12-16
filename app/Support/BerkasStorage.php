<?php

namespace App\Support;

use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BerkasStorage
{
    private function disk(): FilesystemAdapter
    {
        return Storage::disk('s3');
    }

    private function validPath(string $path): bool
    {
        return (bool) preg_match(
            '#^(poster|foto|cover)/[a-f0-9]{32}\.(jpg|jpeg|png|webp)$#i',
            $path
        );
    }

    public function store(UploadedFile $file, string $folder): string
    {
        abort_unless(
            in_array($folder, ['poster', 'foto', 'cover'], true),
            404
        );

        $extension = strtolower($file->getClientOriginalExtension());
        $name = bin2hex(random_bytes(16)).'.'.$extension;
        $path = $folder.'/'.$name;

        $uploaded = $this->disk()->putFileAs(
            $folder,
            $file,
            $name
        );

        if ($uploaded === false) {
            throw new RuntimeException(
                'Gagal mengunggah file ke Supabase Storage.'
            );
        }

        return $path;
    }

    public function delete(string $relativePath): void
    {
        abort_unless($this->validPath($relativePath), 404);

        if (! $this->disk()->delete($relativePath)) {
            throw new RuntimeException('Gagal menghapus file dari Supabase Storage.');
        }
    }

    public function stream(string $relativePath): StreamedResponse
    {
        abort_unless($this->validPath($relativePath), 404);

        abort_unless($this->disk()->exists($relativePath), 404);

        return response()->stream(
            function () use ($relativePath): void {
                $stream = $this->disk()->readStream($relativePath);

                if ($stream === false) {
                    abort(404);
                }

                try {
                    fpassthru($stream);
                } finally {
                    if (is_resource($stream)) {
                        fclose($stream);
                    }
                }
            },
            200,
            [
                'Content-Type' => $this->disk()->mimeType($relativePath)
                    ?: 'application/octet-stream',
                'X-Content-Type-Options' => 'nosniff',
                'Cache-Control' => 'private, max-age=3600',
            ]
        );
    }

    public function getContents(string $relativePath): string
    {
        abort_unless($this->validPath($relativePath), 404);

        return $this->disk()->get($relativePath);
    }
}
