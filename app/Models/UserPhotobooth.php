<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserPhotobooth extends Model
{
    protected $fillable = [
        'whatsapp_number',
        'grid_type',
        'photo_count',
        'theme_id',
        'orientation_mode',
        'effect_type',
        'final_image_path',
    ];
}
