<?php

namespace App\Support;

use App\Models\Document;
use App\Models\Engagement;
use App\Models\JobAssignmentFile;
use App\Models\ServiceOrder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Puts a file a vendor uploaded against a job onto the ORDER it belongs to.
 *
 * A vendor upload used to live only in job_assignment_files, which only the
 * vendor's own job page reads -- so the file never reached the Admin >
 * Documents page, the assigned advisor, or the client, whatever happened to
 * the order afterwards. Everything those screens show is a `documents` row
 * attached to the Engagement / ServiceOrder, so this creates one.
 *
 * The document is a COPY of the stored file (a client/staff action on the
 * document can never remove the vendor's own copy), starts as "pending" so
 * staff see it under "Awaiting review", and counts as a staff-side upload
 * (uploaded_by_user_id is set) -- the client sees it but cannot replace or
 * delete it. job_assignment_files.document_id remembers the link, so it is
 * only ever published once, even if an admin later removes the document.
 */
class VendorDeliverables
{
    public static function publish(JobAssignmentFile $file): ?Document
    {
        if ($file->document_id) {
            return null; // already on the order (or deliberately removed since)
        }

        $order = $file->jobAssignment()->first()?->assignable;

        // Documents can only hang off these two (Document::DOCUMENTABLE_TYPES).
        if (! ($order instanceof Engagement || $order instanceof ServiceOrder) || ! $order->client_id) {
            return null;
        }

        $disk = Storage::disk('local');

        if (! $disk->exists($file->file_path)) {
            return null;
        }

        $alias = $order instanceof Engagement ? 'engagement' : 'service-order';
        $extension = strtolower(pathinfo($file->original_filename, PATHINFO_EXTENSION));
        $newPath = 'documents/' . $alias . '/' . $order->id . '/' . Str::random(40) . ($extension !== '' ? '.' . $extension : '');

        $disk->copy($file->file_path, $newPath);

        $document = Document::create([
            'client_id' => $order->client_id,
            'documentable_type' => get_class($order),
            'documentable_id' => $order->id,
            'type' => 'other',
            'description' => $file->title ?: $file->original_filename,
            'file_path' => $newPath,
            'original_filename' => $file->original_filename,
            'mime_type' => $file->mime_type,
            'size_bytes' => $file->size_bytes,
            'status' => 'pending',
            'uploaded_by_user_id' => $file->uploaded_by,
        ]);

        $file->forceFill(['document_id' => $document->id])->save();

        return $document;
    }
}
