<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\PaymentStatus;
use Illuminate\Http\Request;

class PaymentStatusController extends Controller
{
    public function index()
    {
        return response()->json(PaymentStatus::orderBy('sort_order')->get());
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|unique:payment_statuses',
            'display_name' => 'required|string',
            'color' => 'nullable|string',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ]);

        $status = PaymentStatus::create($validated);
        return response()->json($status, 201);
    }

    public function show(PaymentStatus $paymentStatus)
    {
        return response()->json($paymentStatus);
    }

    public function update(Request $request, PaymentStatus $paymentStatus)
    {
        $validated = $request->validate([
            'name' => 'required|string|unique:payment_statuses,name,' . $paymentStatus->id,
            'display_name' => 'required|string',
            'color' => 'nullable|string',
            'is_active' => 'boolean',
            'sort_order' => 'integer',
        ]);

        $paymentStatus->update($validated);
        return response()->json($paymentStatus);
    }

    public function destroy(PaymentStatus $paymentStatus)
    {
        $paymentStatus->delete();
        return response()->json(null, 204);
    }
}
