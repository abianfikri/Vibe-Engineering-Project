<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use App\Services\user_photobooth_service;
use Inertia\Inertia;
use Illuminate\Support\Facades\Storage;

class UserPhotoboothController extends Controller
{
    protected $photoboothService;

    /**
     * Inject user_photobooth_service.
     *
     * @param user_photobooth_service $photoboothService
     */
    public function __construct(user_photobooth_service $photoboothService)
    {
        $this->photoboothService = $photoboothService;
    }

    /**
     * Display the Photobooth Web Page.
     *
     * @return \Inertia\Response
     */
    public function index()
    {
        return Inertia::render('Photobooth');
    }

    /**
     * Handle the POST request to capture, process, and send photos.
     *
     * @param Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'whatsapp_number' => ['required', 'string', 'regex:/^\+?[0-9]{9,15}$/'],
            'grid_type' => ['required', 'integer', 'in:1,2,3,4'],
            'photo_count' => ['required', 'integer', 'min:1', 'max:10'],
            'theme_id' => ['nullable', 'string', 'in:theme_1,theme_2,theme_3'],
            'orientation_mode' => ['required', 'string', 'in:portrait,landscape,square'],
            'effect_type' => ['nullable', 'string', 'in:normal,grayscale,sepia,vintage'],
            'images' => ['required', 'array', 'min:1'],
            'images.*' => ['required', 'string'], // Each is a base64 string
        ]);

        try {
            $result = $this->photoboothService->processAndSendPhoto($validated);
            return response()->json($result, 201);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Gagal memproses sesi foto: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * Download the compiled photo file.
     *
     * @param string $filename
     * @return \Symfony\Component\HttpFoundation\BinaryFileResponse
     */
    public function download($filename)
    {
        $filePath = 'photobooth/' . $filename;
        if (!Storage::disk('public')->exists($filePath)) {
            abort(404, 'File foto tidak ditemukan.');
        }

        return response()->download(Storage::disk('public')->path($filePath));
    }
}
