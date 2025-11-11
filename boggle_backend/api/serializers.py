from rest_framework import serializers
from .models import Games, Leaderboard
from django.contrib.auth.models import User

class GamesSerializer(serializers.ModelSerializer):
    class Meta:
        model = Games
        fields = '__all__'
        read_only_fields = ('id', 'created_at')

class LeaderboardSerializer(serializers.ModelSerializer):
    user = serializers.StringRelatedField(read_only=True)
    game_name = serializers.CharField(source='game.name', read_only=True)
    
    class Meta:
        model = Leaderboard
        fields = '__all__'
        read_only_fields = ('id', 'played_at')

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email')
        extra_kwargs = {'password': {'write_only': True}}

