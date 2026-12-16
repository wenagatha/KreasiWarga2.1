<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'detector' => [
        'driver' => env('DETECTOR_DRIVER', 'sightengine'),
        'user' => env('DETECTOR_USER'),
        'secret' => env('DETECTOR_SECRET'),
        'url' => env('DETECTOR_URL', 'http://127.0.0.1:8001'),
        'token' => env('DETECTOR_TOKEN'),
        'threshold' => (float) env('DETECTOR_THRESHOLD', 0.7),
        'cafile' => env('DETECTOR_CA_BUNDLE'),
    ],
];
