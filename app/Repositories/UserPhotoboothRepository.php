<?php

namespace App\Repositories;

use App\Models\UserPhotobooth;

class UserPhotoboothRepository
{
    /**
     * Save the photobooth session log to the database.
     *
     * @param array $data
     * @return UserPhotobooth
     */
    public function saveSession(array $data)
    {
        return UserPhotobooth::create($data);
    }
}
