<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;
use App\Models\UserPhotobooth;
use Tests\TestCase;

class UserPhotoboothTest extends TestCase
{
    use DatabaseTransactions;

    /**
     * Test that the guest photobooth page can be accessed.
     */
    public function test_guest_can_access_photobooth_page(): void
    {
        $response = $this->get('/photobooth');

        $response->assertStatus(200);
    }

    /**
     * Test that a guest can submit captured photos and process them.
     */
    public function test_guest_can_submit_and_compile_photobooth_photos(): void
    {
        // 1. Create a tiny valid 10x10 base64 PNG image for testing
        // This is a real 10x10 transparent PNG base64 string
        $testBase64Png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

        // 2. Submit the payload
        $payload = [
            'whatsapp_number' => '081234567890',
            'grid_type' => 4,
            'photo_count' => 4,
            'theme_id' => 'theme_1',
            'orientation_mode' => 'portrait',
            'effect_type' => 'normal',
            'images' => [
                $testBase64Png,
                $testBase64Png,
                $testBase64Png,
                $testBase64Png
            ]
        ];

        $response = $this->postJson('/api/photobooth', $payload);

        // 3. Assert Response
        $response->assertStatus(201)
                 ->assertJsonStructure([
                     'success',
                     'session' => [
                         'id',
                         'whatsapp_number',
                         'grid_type',
                         'photo_count',
                         'theme_id',
                         'orientation_mode',
                         'effect_type',
                         'final_image_path',
                         'created_at',
                         'updated_at'
                     ],
                     'image_url'
                 ]);

        $responseData = $response->json();
        $this->assertTrue($responseData['success']);

        // 4. Assert Database Record
        $this->assertDatabaseHas('user_photobooths', [
            'whatsapp_number' => '081234567890',
            'grid_type' => 4,
            'photo_count' => 4,
            'theme_id' => 'theme_1',
            'orientation_mode' => 'portrait',
            'effect_type' => 'normal',
        ]);

        // 5. Assert Final Compiled Image File exists in Storage
        $dbRecord = UserPhotobooth::latest('id')->first();
        $this->assertNotNull($dbRecord);
        
        $filePath = storage_path('app/public/' . $dbRecord->final_image_path);
        $this->assertTrue(file_exists($filePath), "Compiled photobooth image was not created at: " . $filePath);

        // Clean up test file
        if (file_exists($filePath)) {
            unlink($filePath);
        }
    }

    /**
     * Test that invalid inputs are correctly rejected by validation.
     */
    public function test_invalid_photobooth_submissions_are_rejected(): void
    {
        // Missing whatsapp number and empty images list
        $payload = [
            'grid_type' => 9, // Invalid grid
            'photo_count' => 4,
            'theme_id' => 'invalid_theme',
            'orientation_mode' => 'portrait',
            'images' => []
        ];

        $response = $this->postJson('/api/photobooth', $payload);

        $response->assertStatus(422)
                 ->assertJsonValidationErrors([
                     'whatsapp_number',
                     'grid_type',
                     'theme_id',
                     'images'
                 ]);
    }

    /**
     * Test that a guest can download a compiled photo file.
     */
    public function test_guest_can_download_compiled_photobooth_photo(): void
    {
        Storage::disk('public')->put('photobooth/test_photo.png', 'fake png content');

        $response = $this->get('/photobooth/download/test_photo.png');

        $response->assertStatus(200);
        $response->assertHeader('content-disposition', 'attachment; filename=test_photo.png');

        Storage::disk('public')->delete('photobooth/test_photo.png');
    }

    /**
     * Test that downloading a non-existent photo returns 404.
     */
    public function test_downloading_non_existent_photo_returns_404(): void
    {
        $response = $this->get('/photobooth/download/does_not_exist.png');

        $response->assertStatus(404);
    }
}
