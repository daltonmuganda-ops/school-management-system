
from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.db import transaction

from students.models import Student
from teachers.models import Teacher, TeacherSubjectAssignment

from academics.models import (
    AcademicYear,
    Term,
    ClassRoom,
    Subject,
    ClassSubject,
    Attendance,
)

from notifications.models import Notification
from examinations.models import Examination, ExamSubject, Result
from fee.models import FeeStructure, StudentFee, Payment


User = get_user_model()


# STUDENT SERIALIZERS

class StudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = '__all__'


class StudentRegistrationSerializer(serializers.ModelSerializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    class Meta:
        model = Student
        fields = [
            'username',
            'password',
            'student_reg',
            'first_name',
            'last_name',
            'date_of_birth',
            'phone',
            'address',
        ]

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError(
                "This username is already taken."
            )
        return value

    @transaction.atomic
    def create(self, validated_data):
        username = validated_data.pop('username')
        password = validated_data.pop('password')

        user = User.objects.create_user(
            username=username,
            password=password,
            role='student'
        )

        student = Student.objects.create(
            user=user,
            approval_status='pending',
            **validated_data
        )

        return student


# TEACHER SERIALIZERS
class TeacherSerializer(serializers.ModelSerializer):
    class Meta:
        model = Teacher
        fields = '__all__'


class TeacherRegistrationSerializer(serializers.ModelSerializer):
    username = serializers.CharField()
    password = serializers.CharField(write_only=True)

    class Meta:
        model = Teacher
        fields = [
            'username',
            'password',
            'teacher_reg',
            'first_name',
            'last_name',
            'position',
        ]

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError(
                "This username is already taken."
            )
        return value

    @transaction.atomic
    def create(self, validated_data):
        username = validated_data.pop('username')
        password = validated_data.pop('password')

        user = User.objects.create_user(
            username=username,
            password=password,
            role='teacher',
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name']
        )

        return Teacher.objects.create(
            user=user,
            **validated_data
        )


class TeacherSubjectAssignmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = TeacherSubjectAssignment
        fields = '__all__'


# ACADEMIC YEAR SERIALIZER
class AcademicYearSerializer(serializers.ModelSerializer):

    class Meta:
        model = AcademicYear
        fields = '__all__'

    @transaction.atomic
    def create(self, validated_data):
        is_current = validated_data.get('is_current', False)

        if is_current:
            AcademicYear.objects.filter(
                is_current=True
            ).update(is_current=False)

        return AcademicYear.objects.create(**validated_data)

    @transaction.atomic
    def update(self, instance, validated_data):
        is_current = validated_data.get(
            'is_current',
            instance.is_current
        )

        if is_current:
            AcademicYear.objects.exclude(
                pk=instance.pk
            ).filter(
                is_current=True
            ).update(is_current=False)

        return super().update(instance, validated_data)



# TERM SERIALIZER
class TermSerializer(serializers.ModelSerializer):
    class Meta:
        model = Term
        fields = '__all__'


# CLASSROOM SERIALIZER
class ClassRoomSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClassRoom
        fields = '__all__'


# SUBJECT SERIALIZER
class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = '__all__'



# CLASS SUBJECT SERIALIZER
class ClassSubjectSerializer(serializers.ModelSerializer):
    classroom_name = serializers.CharField(
        source='classroom.name',
        read_only=True
    )

    subject_name = serializers.CharField(
        source='subject.name',
        read_only=True
    )

    subject_code = serializers.CharField(
        source='subject.code',
        read_only=True
    )

    class Meta:
        model = ClassSubject
        fields = '__all__'

# ATTENDANCE SERIALIZER

class AttendanceSerializer(serializers.ModelSerializer):
    student_name = serializers.StringRelatedField(
        source='student',
        read_only=True
    )

    classroom_name = serializers.CharField(
        source='classroom.name',
        read_only=True
    )

    class Meta:
        model = Attendance
        fields = '__all__'

    def validate(self, attrs):
        student = attrs.get(
            'student',
            getattr(self.instance, 'student', None)
        )

        classroom = attrs.get(
            'classroom',
            getattr(self.instance, 'classroom', None)
        )

        if student and classroom:
            if student.classroom_id != classroom.id:
                raise serializers.ValidationError({
                    'student': 'This student is not assigned to the selected classroom.'
                })

        return attrs




# NOTIFICATION SERIALIZER
class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = '__all__'


# EXAMINATION SERIALIZERS
class ExaminationSerializer(serializers.ModelSerializer):
    academic_year_name = serializers.CharField(
        source='academic_year.year',
        read_only=True
    )

    term_name = serializers.CharField(
        source='term.name',
        read_only=True
    )

    class Meta:
        model = Examination
        fields = '__all__'

    def validate(self, attrs):
        start_date = attrs.get(
            'start_date',
            getattr(self.instance, 'start_date', None)
        )

        end_date = attrs.get(
            'end_date',
            getattr(self.instance, 'end_date', None)
        )

        if start_date and end_date and end_date < start_date:
            raise serializers.ValidationError(
                "The end date cannot be before the start date."
            )

        return attrs


class ExamSubjectSerializer(serializers.ModelSerializer):
    examination_name = serializers.CharField(
        source='examination.name',
        read_only=True
    )

    subject_name = serializers.CharField(
        source='subject.name',
        read_only=True
    )

    class Meta:
        model = ExamSubject
        fields = '__all__'


class ResultSerializer(serializers.ModelSerializer):
    grade = serializers.CharField(read_only=True)

    student_name = serializers.CharField(
        source='student.get_full_name',
        read_only=True
    )

    examination_name = serializers.CharField(
        source='exam_subject.examination.name',
        read_only=True
    )

    subject_name = serializers.CharField(
        source='exam_subject.subject.name',
        read_only=True
    )

    class Meta:
        model = Result
        fields = '__all__'

    def validate_marks(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError(
                "Marks must be between 0 and 100."
            )

        return value


# FEE STRUCTURE SERIALIZER
class FeeStructureSerializer(serializers.ModelSerializer):
    class Meta:
        model = FeeStructure
        fields = '__all__'

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "The fee amount must be greater than zero."
            )

        return value



# STUDENT FEE SERIALIZER
class StudentFeeSerializer(serializers.ModelSerializer):
    amount_required = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        read_only=True
    )

    amount_paid = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        read_only=True
    )

    balance = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        read_only=True
    )

    payment_status = serializers.CharField(read_only=True)

    class Meta:
        model = StudentFee
        fields = [
            'id',
            'student',
            'fee_structure',
            'amount_required',
            'amount_paid',
            'balance',
            'payment_status',
        ]

# PAYMENT SERIALIZER
class PaymentSerializer(serializers.ModelSerializer):

    class Meta:
        model = Payment
        fields = '__all__'
        read_only_fields = [
            'payment_date',
            'status',
            'checkout_request_id',
            'merchant_request_id',
            'result_description',
        ]

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError(
                "Payment amount must be greater than zero."
            )
        return value

    def validate(self, attrs):
        student_fee = attrs.get(
            'student_fee',
            getattr(self.instance, 'student_fee', None)
        )

        amount = attrs.get(
            'amount',
            getattr(self.instance, 'amount', None)
        )

        if student_fee and amount is not None:
            outstanding = student_fee.balance

            if self.instance and self.instance.status == 'Confirmed':
                outstanding += self.instance.amount

            if amount > outstanding:
                raise serializers.ValidationError({
                    'amount': 'Payment exceeds the outstanding fee balance.'
                })

        return attrs