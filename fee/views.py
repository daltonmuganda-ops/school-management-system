
from django.shortcuts import render, redirect, get_object_or_404
from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db.models import Sum

from .models import FeeStructure, StudentFee, Payment
from .forms import FeeStructureForm, StudentFeeForm, PaymentForm


@login_required
def fee_dashboard(request):
    student_fees = StudentFee.objects.all()
    payments = Payment.objects.filter(
        status='Confirmed'
    )

    total_expected = sum(
        (fee.amount_required for fee in student_fees), 0
    )

    total_paid = payments.aggregate(
        total=Sum('amount')
    )['total'] or 0

    total_balance = total_expected - total_paid

    context = {
        'total_students': student_fees.values('student').distinct().count(),
        'total_expected': total_expected,
        'total_paid': total_paid,
        'total_balance': total_balance,
        'recent_payments': payments.select_related(
            'student_fee__student'
        ).order_by('-payment_date')[:10],
    }

    return render(request, 'fee/fee_dashboard.html', context)


@login_required
def fee_structure_list(request):
    structures = FeeStructure.objects.select_related(
        'academic_year', 'term', 'classroom'
    )

    return render(request, 'fee/fee_structure_list.html', {
        'structures': structures
    })


@login_required
def fee_structure_create(request):
    if request.method == 'POST':
        form = FeeStructureForm(request.POST)

        if form.is_valid():
            form.save()
            messages.success(request, 'Fee structure created successfully.')
            return redirect('fee:fee_structure_list')
    else:
        form = FeeStructureForm()

    return render(request, 'fee/fee_structure_form.html', {
        'form': form
    })


@login_required
def student_fee_list(request):
    student_fees = StudentFee.objects.select_related(
        'student', 'fee_structure'
    )

    return render(request, 'fee/student_fee_list.html', {
        'student_fees': student_fees
    })


@login_required
def student_fee_create(request):
    if request.method == 'POST':
        form = StudentFeeForm(request.POST)

        if form.is_valid():
            form.save()
            messages.success(request, 'Student fee assigned successfully.')
            return redirect('fee:student_fee_list')
    else:
        form = StudentFeeForm()

    return render(request, 'fee/student_fee_form.html', {
        'form': form
    })


@login_required
def payment_create(request):
    if request.method == 'POST':
        form = PaymentForm(request.POST)

        if form.is_valid():
            form.save()
            messages.success(request, 'Payment recorded successfully.')
            return redirect('fee:fee_dashboard')
    else:
        form = PaymentForm()

    return render(request, 'fee/payment_form.html', {
        'form': form
    })


@login_required
def fee_report(request):
    student_fees = StudentFee.objects.select_related(
        'student', 'fee_structure'
    )

    total_paid = Payment.objects.aggregate(
        total=Sum('amount')
    )['total'] or 0

    total_expected = sum(
        (fee.amount_required for fee in student_fees), 0
    )

    return render(request, 'fee/fee_report.html', {
        'student_fees': student_fees,
        'total_expected': total_expected,
        'total_paid': total_paid,
        'total_balance': total_expected - total_paid,
    })


@login_required
def fee_report(request):
    student_fees = StudentFee.objects.select_related(
        'student',
        'fee_structure',
        'fee_structure__academic_year',
        'fee_structure__term'
    )

    total_expected = sum(
        (fee.amount_required for fee in student_fees), 0
    )

    total_paid = Payment.objects.filter(
        status='Confirmed'
    ).aggregate(
        total=Sum('amount')
    )['total'] or 0

    total_balance = total_expected - total_paid

    context = {
        'student_fees': student_fees,
        'total_expected': total_expected,
        'total_paid': total_paid,
        'total_balance': total_balance,
    }

    return render(request, 'fee/fee_report.html', context)
