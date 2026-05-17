<?php

namespace App\Services;

use App\Repositories\UserPhotoboothRepository;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class user_photobooth_service
{
    protected $repository;

    /**
     * Inject Repository into Service.
     *
     * @param UserPhotoboothRepository $repository
     */
    public function __construct(UserPhotoboothRepository $repository)
    {
        $this->repository = $repository;
    }

    /**
     * Process the photobooth session, compile grid image, and send it to WhatsApp.
     *
     * @param array $payload
     * @return array
     */
    public function processAndSendPhoto(array $payload)
    {
        $whatsappNumber = $payload['whatsapp_number'];
        $gridType = (int) $payload['grid_type'];
        $photoCount = (int) $payload['photo_count'];
        $themeId = $payload['theme_id'] ?? 'theme_1';
        $orientationMode = $payload['orientation_mode'] ?? 'portrait';
        $effectType = $payload['effect_type'] ?? 'normal';
        $base64Images = $payload['images'] ?? []; // Array of base64 images

        // 1. Process base64 images into GD resources
        $gdImages = [];
        foreach ($base64Images as $base64) {
            $imageResource = $this->createGdResourceFromBase64($base64);
            if ($imageResource) {
                // Apply visual filter effect
                $this->applyEffect($imageResource, $effectType);
                $gdImages[] = $imageResource;
            }
        }

        // Pad if there are fewer images than required
        while (count($gdImages) < $photoCount && count($gdImages) > 0) {
            // Duplicate the last image to fill empty grids
            $gdImages[] = $gdImages[count($gdImages) - 1];
        }

        // 2. Determine individual photo size based on orientation
        $singleW = 500;
        $singleH = 500;
        if ($orientationMode === 'portrait') {
            $singleW = 450;
            $singleH = 600;
        } elseif ($orientationMode === 'landscape') {
            $singleW = 600;
            $singleH = 450;
        } elseif ($orientationMode === 'square') {
            $singleW = 500;
            $singleH = 500;
        }

        // 3. Define spacing, margins, and layout based on Grid Type
        $padding = 20; // Padding between photos
        $outerMargin = 30; // Margin around the whole grid
        $bottomBrandingHeight = 120; // Height of the footer for branding

        // Calculate canvas dimensions and grid positions
        $cols = 1;
        $rows = 1;

        if ($gridType === 1) {
            $cols = 1;
            $rows = 1;
        } elseif ($gridType === 2) {
            // 2 grid is vertical strip (1 col, 2 rows)
            $cols = 1;
            $rows = 2;
        } elseif ($gridType === 3) {
            // 3 grid is vertical strip (1 col, 3 rows)
            $cols = 1;
            $rows = 3;
        } elseif ($gridType === 4) {
            // 4 grid is 2x2
            $cols = 2;
            $rows = 2;
        }

        $canvasWidth = ($cols * $singleW) + (($cols - 1) * $padding) + ($outerMargin * 2);
        $canvasHeight = ($rows * $singleH) + (($rows - 1) * $padding) + ($outerMargin * 2) + $bottomBrandingHeight;

        // 4. Create main Canvas
        $canvas = imagecreatetruecolor($canvasWidth, $canvasHeight);

        // 5. Apply Theme background color
        $bgR = 255; $bgG = 255; $bgB = 255; // Default white
        $textR = 0; $textG = 0; $textB = 0; // Default black

        if ($themeId === 'theme_1') {
            // Modern Pastel: soft lilac/lavender '#F5F3FF'
            $bgR = 245; $bgG = 243; $bgB = 255;
            $textR = 109; $textG = 40; $textB = 217; // Indigo '#6D28D9'
        } elseif ($themeId === 'theme_2') {
            // Retro Vintage: warm cardboard '#FEF3C7'
            $bgR = 254; $bgG = 243; $bgB = 199;
            $textR = 120; $textG = 53; $textB = 4; // Dark amber '#78350F'
        } elseif ($themeId === 'theme_3') {
            // Sleek Dark: deep charcoal '#1F2937'
            $bgR = 31; $bgG = 41; $bgB = 55;
            $textR = 255; $textG = 255; $textB = 255; // White
        }

        $bgColor = imagecolorallocate($canvas, $bgR, $bgG, $bgB);
        imagefill($canvas, 0, 0, $bgColor);

        // 6. Draw individual photos onto the Canvas
        for ($i = 0; $i < ($cols * $rows); $i++) {
            if (!isset($gdImages[$i])) break;

            $colIdx = $i % $cols;
            $rowIdx = floor($i / $cols);

            $posX = $outerMargin + ($colIdx * ($singleW + $padding));
            $posY = $outerMargin + ($rowIdx * ($singleH + $padding));

            // Copy and resize photo to fit the canvas slot
            $photo = $gdImages[$i];
            $origW = imagesx($photo);
            $origH = imagesy($photo);

            // Draw a subtle border around the image slot
            $borderColor = imagecolorallocate($canvas, 229, 231, 235); // Light Gray '#E5E7EB'
            if ($themeId === 'theme_3') {
                $borderColor = imagecolorallocate($canvas, 75, 85, 99); // Dark Gray '#4B5563'
            }
            imagerectangle($canvas, $posX - 1, $posY - 1, $posX + $singleW, $posY + $singleH, $borderColor);

            imagecopyresampled(
                $canvas, $photo,
                $posX, $posY,
                0, 0,
                $singleW, $singleH,
                $origW, $origH
            );

            // Free individual photo memory
            imagedestroy($photo);
        }

        // 7. Draw branding/footer text at the bottom
        $brandingText = "ANTIGRAVITY PHOTOBOOTH";
        $subText = date('d.m.Y') . " • Vibe-Engineering-Project";
        
        // Draw string using native GD font (font size 5 is largest standard font)
        // Calculating center alignment
        $fontWidth = 9; // Approx width of font 5 character
        $textLen = strlen($brandingText);
        $textX = ($canvasWidth - ($textLen * $fontWidth)) / 2;
        $textY = $canvasHeight - $bottomBrandingHeight + 35;
        
        $brandColor = imagecolorallocate($canvas, $textR, $textG, $textB);
        imagestring($canvas, 5, $textX, $textY, $brandingText, $brandColor);

        // Subtext (font size 3)
        $subFontWidth = 7;
        $subTextLen = strlen($subText);
        $subTextX = ($canvasWidth - ($subTextLen * $subFontWidth)) / 2;
        $subTextY = $textY + 25;
        imagestring($canvas, 3, $subTextX, $subTextY, $subText, $brandColor);

        // 8. Save compiled image to Storage
        $fileName = 'photobooth_' . Str::random(16) . '.png';
        $relativeFolder = 'public/photobooth';
        $fullPath = storage_path('app/' . $relativeFolder . '/' . $fileName);

        // Ensure directories exist
        if (!file_exists(storage_path('app/' . $relativeFolder))) {
            mkdir(storage_path('app/' . $relativeFolder), 0755, true);
        }

        // Save image file
        imagepng($canvas, $fullPath);
        imagedestroy($canvas);

        // Symlink URL
        $publicUrl = asset('storage/photobooth/' . $fileName);

        // 9. Record to Database using Repository
        $dbData = [
            'whatsapp_number' => $whatsappNumber,
            'grid_type' => $gridType,
            'photo_count' => $photoCount,
            'theme_id' => $themeId,
            'orientation_mode' => $orientationMode,
            'effect_type' => $effectType,
            'final_image_path' => 'photobooth/' . $fileName,
        ];
        $session = $this->repository->saveSession($dbData);

        // 10. Send WhatsApp Message (Simulated / Configurable API Call)
        $this->sendWhatsAppNotification($whatsappNumber, $publicUrl);

        return [
            'success' => true,
            'session' => $session,
            'image_url' => $publicUrl,
        ];
    }

    /**
     * Decode base64 string to a GD image resource.
     *
     * @param string $base64String
     * @return resource|false
     */
    protected function createGdResourceFromBase64($base64String)
    {
        // Strip data:image/png;base64 header if present
        if (preg_match('/^data:image\/(\w+);base64,/', $base64String, $type)) {
            $base64String = substr($base64String, strpos($base64String, ',') + 1);
            $type = strtolower($type[1]); // png, jpeg, webp
        } else {
            return false;
        }

        $decodedData = base64_decode($base64String);
        if ($decodedData === false) {
            return false;
        }

        return imagecreatefromstring($decodedData);
    }

    /**
     * Apply a visual filter effect using PHP GD imagefilter.
     *
     * @param resource $image
     * @param string $effect
     * @return void
     */
    protected function applyEffect($image, $effect)
    {
        if ($effect === 'grayscale') {
            imagefilter($image, IMG_FILTER_GRAYSCALE);
        } elseif ($effect === 'sepia') {
            imagefilter($image, IMG_FILTER_GRAYSCALE);
            imagefilter($image, IMG_FILTER_COLORIZE, 90, 60, 40);
        } elseif ($effect === 'vintage') {
            // Warm vintage tone (add amber/red, reduce blue, slightly increase brightness)
            imagefilter($image, IMG_FILTER_COLORIZE, 40, 20, -10);
            imagefilter($image, IMG_FILTER_BRIGHTNESS, 10);
            imagefilter($image, IMG_FILTER_CONTRAST, -5);
        }
    }

    /**
     * Simulate sending a WhatsApp message with the photo link.
     *
     * @param string $number
     * @param string $imageUrl
     * @return void
     */
    protected function sendWhatsAppNotification($number, $imageUrl)
    {
        $message = "Halo! Ini adalah foto keseruan Anda dari Antigravity Photobooth! 🎉\n\nSilakan download foto Anda di sini: $imageUrl\n\nTerima kasih telah mencobanya!";

        // Log the WhatsApp action
        Log::info("WhatsApp API Dispatch Log:", [
            'to' => $number,
            'message' => $message,
            'image_url' => $imageUrl
        ]);

        // Attempt generic/mock HTTP call if configured (e.g. Fonnte or Meta)
        $apiUrl = env('WA_API_URL');
        $apiKey = env('WA_API_KEY');

        if ($apiUrl && $apiKey) {
            try {
                // Example for generic HTTP Post (e.g. Fonnte: https://api.fonnte.com/send)
                Http::withHeaders([
                    'Authorization' => $apiKey
                ])->post($apiUrl, [
                    'target' => $number,
                    'message' => $message,
                    'url' => $imageUrl
                ]);
            } catch (\Exception $e) {
                Log::error("Failed sending live WhatsApp notification: " . $e->getMessage());
            }
        }
    }
}
