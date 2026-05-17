<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('user_photobooths', function (Blueprint $table) {
            $table->id();
            $table->string('whatsapp_number');
            $table->integer('grid_type');
            $table->integer('photo_count');
            $table->string('theme_id');
            $table->string('orientation_mode');
            $table->string('effect_type')->nullable();
            $table->string('final_image_path');
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_photobooths');
    }
};
