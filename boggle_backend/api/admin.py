from django.contrib import admin
from .models import Games, Leaderboard

@admin.register(Games)
class GamesAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'size', 'user', 'created_at')
    list_filter = ('size', 'created_at')
    search_fields = ('name',)

@admin.register(Leaderboard)
class LeaderboardAdmin(admin.ModelAdmin):
    list_display = ('user', 'game', 'score', 'words_found', 'played_at')
    list_filter = ('played_at',)
    search_fields = ('user__username', 'game__name')
